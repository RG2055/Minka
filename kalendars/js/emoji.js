/**
 * Minka Emoji System v2.0
 * - Tab categories with large grid
 * - Live preview of worker card
 * - Rare/locked emoji by LVL
 * - Hover scale effect
 * - Top-right position in side panel
 */
(function() {
  'use strict';

  var SYNC_CFG   = window.MINKA_SYNC || {};
  var GIST_ID    = window.MINKA_GIST_ID    || SYNC_CFG.gistId    || '';
  var GIST_TOKEN = window.MINKA_GIST_TOKEN || SYNC_CFG.gistToken || '';
  var GIST_FILE  = 'minka_emoji.json';
  var POLL_MS    = 300000; /* 5 min (was 60s) — lighter background polling */
  var LOCAL_KEY  = 'minka_emoji_v2';

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeWorkerName(value) {
    var name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
    if (!name || name.length > 64 || /[<>&"'`\\\u0000-\u001f\u007f]/.test(name)) return '';
    return name;
  }

  function safeEmoji(value) {
    if (value == null || value === '') return '';
    var emoji = typeof value === 'string' ? value.trim() : '';
    if (!emoji || emoji.length > 64 || /[<>&"'`\\\u0000-\u001f\u007f]/.test(emoji)) return '';
    return emoji;
  }

  function canonicalWorkerIdentityName(value) {
    var raw = safeWorkerName(value).toLowerCase();
    if (raw.normalize) raw = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    var hash = 2166136261;
    for (var i = 0; i < raw.length; i++) {
      hash ^= raw.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    var identityHash = (hash >>> 0).toString(36);
    if (identityHash === '3vftwm' || identityHash === 'bdyfi3') return 'worker-identity-01';
    return raw;
  }

  function getEmojiForWorker(name) {
    var exact = safeEmoji(_data[name]);
    if (exact) return exact;
    var identity = canonicalWorkerIdentityName(name);
    if (!identity) return null;
    var keys = Object.keys(_data || {});
    for (var i = 0; i < keys.length; i++) {
      if (canonicalWorkerIdentityName(keys[i]) !== identity) continue;
      var aliased = safeEmoji(_data[keys[i]]);
      if (aliased) return aliased;
    }
    return null;
  }

  function sanitizeEmojiMap(value) {
    var clean = {};
    if (!value || typeof value !== 'object' || Array.isArray(value)) return clean;
    Object.keys(value).forEach(function(rawName) {
      if (/^(?:skins:|skin-art::)/.test(rawName)) return;
      var name = safeWorkerName(rawName);
      var emoji = safeEmoji(value[rawName]);
      if (name && emoji) clean[name] = emoji;
    });
    return clean;
  }
  function hasApiAuth() {
    return !!(window.MinkaApi && typeof window.MinkaApi.apiFetch === 'function' && window.MinkaApi.getToken && window.MinkaApi.getToken());
  }

  function getSyncMode() {
    if (hasApiAuth()) return 'github';
    if (GIST_ID && GIST_TOKEN) return 'github';
    if (GIST_ID) return 'github-read';
    return 'local';
  }

  function getSyncLabel() {
    var mode = getSyncMode();
    if (mode === 'github' || mode === 'github-read') return 'Sinhronizēts';
    return 'Lokāli';
  }

  // ── RARE LOCKED EMOJI (require LVL) ─────────────────────────────────────────
  var LOCKED = {
    '🔥': { lvl: 7,  label: 'Lv.7+'  },
    '🏆': { lvl: 8,  label: 'Lv.8+'  },
    '💎': { lvl: 9,  label: 'Lv.9+'  },
    '👑': { lvl: 10, label: 'Lv.10'  },
  };

  // ── EMOJI SECTIONS ───────────────────────────────────────────────────────────
  var SECTIONS = [
    { id:'all',     label:'⭐',  title:'Visi'        },
    { id:'med',     label:'🩺',  title:'Medicīna'    },
    { id:'mood',    label:'😎',  title:'Sejas'       },
    { id:'energy',  label:'⚡',  title:'Enerģija'    },
    { id:'animals', label:'🦊',  title:'Dzīvnieki'   },
    { id:'nature',  label:'🌿',  title:'Daba'        },
    { id:'stuff',   label:'☕',  title:'Ikdiena'     },
    { id:'rare',    label:'🔒',  title:'Simboli'     },
  ];

  var EMOJI_BY_SECTION = {
    med:     ['🩻','💉','🏥','🤧','🔬','💊','🩺','🩹','🧬','🫀','🧠','🦷','🩸','🧪','🔭','🫁','🤲','🧴','🩼','🦺','🥼','🚑','💪','🧘','🫶','💆','🛌','🏃','🧑‍⚕️','🌡️'],
    mood:    ['😴','😎','🤯','💀','👻','🤖','🦾','😤','🥱','😵','🤪','🧐','😏','🥳','🫡','🥶','🥵','😈','👾','🫠','😑','🙃','😬','🫤','😒','🥺','🫂','💤','😔','🫥'],
    energy:  ['⚡','❄️','🌊','🌪️','☀️','🌙','⛈️','💥','✨','🎯','🚀','💫','🌟','⭐','🌑','🌕','☄️','🌤️','🌧️','🌬️','🔮','🌋','🗻','🌈','💡','🕯️','🪔','🌠','🎆','🌀'],
    animals: ['🦊','🐺','🐱','🦁','🐉','🦋','🦅','🐻','🐼','🦝','🐸','🦎','🦈','🐬','🦌','🦩','🦚','🐙','🦑','🐝','🦔','🐧','🦜','🐊','🦭','🐋','🦘','🐓','🦂','🐆'],
    nature:  ['🌵','🌿','🍀','🌱','🍁','🍂','🌸','🌺','🌻','🌹','🪨','🌲','🌴','🎋','🌾','🪸','🍄','🪴','🫧','🧊','🌍','🏔️','🏕️','🏜️','🏞️','🌅','🌄','🌁','🌃','🐚'],
    stuff:   ['☕','🍕','🎸','🎮','🏂','🤿','🧩','🪄','🎪','🎭','🎨','🎵','🎺','🥊','🎳','🎱','🏹','🔑','🪩','📡','🔦','🛠️','🪓','🎤','🎧','📷','🎁','🃏','🎲','🧸'],
    rare:    ['🔥','🏆','💎','👑'],
  };

  EMOJI_BY_SECTION.med = EMOJI_BY_SECTION.med.concat(['😷','🤒','🤕','🦴','🧫','🧼','🦽','👨‍⚕️','👩‍⚕️']);
  EMOJI_BY_SECTION.med = EMOJI_BY_SECTION.med.filter(function(e,i,a){return a.indexOf(e)===i;});
  EMOJI_BY_SECTION.mood = EMOJI_BY_SECTION.mood.concat(['😍','🥰','🤩','😊','😌','🤔','😇','😜','🤗','😺']);
  // Plain faces first (🙂 and the everyday smileys), then the moods.
  EMOJI_BY_SECTION.mood = ['🙂','😀','😃','😄','😁','😆','😅','😂','🤣','🥲','🥹','☺️','😉','😋','😛','😝','🤭','🤫','😐','😶','🙄','😮','😯','😲','😳','😦','😟','🙁','☹️','😢','😭','😱','😨','😰','😥','😞','😓','😩','😫','😖','😣','😠','😡','🤬','🤠','🤓','🥸','🫣','🫢','🥴','🤥']
    .concat(EMOJI_BY_SECTION.mood).filter(function(e,i,a){return a.indexOf(e)===i;});
  EMOJI_BY_SECTION.energy = EMOJI_BY_SECTION.energy.concat(['🔋','🔌','🌞','🌛','🌩️','🎇','🌫️','🔭','💣','🧨']);
  EMOJI_BY_SECTION.animals = EMOJI_BY_SECTION.animals.concat(['🐶','🐰','🐹','🐮','🐴','🦉','🦄','🐑','🦆','🐯','🐈','🐈‍⬛','😸','🦕','🦖','🫎','🐻‍❄️','🦬','🦤','🪼']);
  EMOJI_BY_SECTION.nature = EMOJI_BY_SECTION.nature.concat(['🍃','🌼','🪻','🪷','🐾','🌥️','🌦️','🌨️','🪵','🌳']);
  EMOJI_BY_SECTION.stuff = EMOJI_BY_SECTION.stuff.concat(['👓','🕹️','🏓','🏀','⚽','🎰','🎬','📚','📎','🪀','🧋','🍜','🪆','🎻','🛸']);
  EMOJI_BY_SECTION.med = EMOJI_BY_SECTION.med.concat(['🧑‍⚕️','👩‍⚕️','👨‍⚕️','🧑‍🔬','👩‍🔬','👨‍🔬','🫀','🫁','🧫','🧯','🧊','🦠','🧵','🧷','🧻','🧽','🪥','🦿','🦾']);
  EMOJI_BY_SECTION.mood = EMOJI_BY_SECTION.mood.concat(['🫡','🫢','🫣','🫨','🫩','🙂‍↔️','🙂‍↕️','😶‍🌫️','😮‍💨','😵‍💫','❤️‍🔥','❤️‍🩹','🫶','🫰','🫱','🫲']);
  EMOJI_BY_SECTION.energy = EMOJI_BY_SECTION.energy.concat(['🫧','🪩','🛸','🛰️','📟','📈','🧭','🧲','⚙️','🪫','🔦','🚨','🟢','🟡','🟠','🔴','🫆']);
  EMOJI_BY_SECTION.animals = EMOJI_BY_SECTION.animals.concat(['🪿','🪽','🐦‍🔥','🫎','🫏','🪼','🪲','🪱','🦥','🦦','🦧','🦣','🦛','🦏','🦓','🦒','🐿️']);
  EMOJI_BY_SECTION.nature = EMOJI_BY_SECTION.nature.concat(['🪾','🪻','🫚','🫛','🫜','🪷','🪸','🪨','🪵','🧋','🌘','🌗','🌖','🌔','🌓','🌒','🌌']);
  EMOJI_BY_SECTION.stuff = EMOJI_BY_SECTION.stuff.concat(['🪭','🪈','🪇','🪉','🪏','🛜','🪫','🫙','🧿','🪬','🪄','🧰','🧪','🧯','🕹️','🖥️','⌨️','🖱️','📱','💻']);
  Object.keys(EMOJI_BY_SECTION).forEach(function(k) {
    EMOJI_BY_SECTION[k] = EMOJI_BY_SECTION[k].filter(function(e,i,a){return a.indexOf(e)===i;});
  });

  // The 38 animals of the anonymous comment authors (ANIMALS in
  // kalendars/js/page/mood-feedback.js) lead the "Dzīvnieki" tab, named plainly.
  var CRITTERS = [
    ['🦊','Lapsa'],['🦔','Ezis'],['🦉','Pūce'],['🐻','Lācis'],['🐼','Panda'],['🐨','Koala'],['🐯','Tīģeris'],['🦁','Lauva'],
    ['🐺','Vilks'],['🦝','Jenots'],['🦦','Ūdrs'],['🦫','Bebrs'],['🦘','Ķengurs'],['🦙','Lama'],['🐧','Pingvīns'],['🦭','Ronis'],
    ['🐬','Delfīns'],['🐙','Astoņkājis'],['🦀','Krabis'],['🦎','Ķirzaka'],['🐸','Varde'],['🦩','Flamingo'],['🦢','Gulbis'],['🦆','Pīle'],
    ['🐝','Bite'],['🦋','Tauriņš'],['🐞','Mārīte'],['🦒','Žirafe'],['🦓','Zebra'],['🦬','Bizons'],['🐴','Zirgs'],['🦄','Vienradzis'],
    ['🐰','Trusis'],['🐹','Kāmis'],['🐱','Kaķis'],['🐭','Pele'],['🦇','Sikspārnis'],['🐉','Pūķis']
  ];
  EMOJI_BY_SECTION.animals = CRITTERS.map(function(c) { return c[0]; }).concat(EMOJI_BY_SECTION.animals)
    .filter(function(e,i,a){return a.indexOf(e)===i;});

  // Build "all" from all sections except rare
  EMOJI_BY_SECTION.all = [];
  ['med','mood','energy','animals','nature','stuff'].forEach(function(k) {
    EMOJI_BY_SECTION.all = EMOJI_BY_SECTION.all.concat(EMOJI_BY_SECTION[k]);
  });
  EMOJI_BY_SECTION.all = EMOJI_BY_SECTION.all.concat(EMOJI_BY_SECTION.rare);
  EMOJI_BY_SECTION.all = EMOJI_BY_SECTION.all.filter(function(e,i,a){return a.indexOf(e)===i;});

  var SECTION_TITLES = {};
  SECTIONS.forEach(function(sec) { SECTION_TITLES[sec.id] = sec.title; });
  SECTION_TITLES['e3d-roji'] = 'Roji 3D'; SECTION_TITLES['e3d-balloon'] = 'Baloni 3D'; SECTION_TITLES['new18'] = 'Jaunie Emoji 18'; SECTION_TITLES.roji = 'Roji'; SECTION_TITLES.balloon = 'Baloni';
  var EMOJI_NAMES = {
    '🩻':'Rentgens','💉':'Šļirce','🏥':'Slimnīca','🔬':'Mikroskops','💊':'Tablete','🩺':'Stetoskops','🩹':'Plāksteris','🧬':'DNS','🫀':'Sirds','🫁':'Plaušas','🧠':'Smadzenes','🩸':'Asinis','🧪':'Mēģene','🚑':'Ātrā palīdzība','🥼':'Halāts','😷':'Maska','🤒':'Slims','🦴':'Kauls',
    '😴':'Miegs','😎':'Foršs','🤯':'Pārslodze','🤖':'Robots','🥱':'Žāva','🫡':'Dežūra','🫠':'Izkusis','😮‍💨':'Izelpa','😵‍💫':'Reibonis','❤️‍🔥':'Deg','❤️‍🩹':'Atkopjas',
    '⚡':'Enerģija','❄️':'Ledus','☀️':'Saule','🌙':'Mēness','🚀':'Raķete','🔮':'Kristāls','🪩':'Disko','🛸':'NLO','🚨':'Trauksme','🟢':'Zaļš','🟡':'Dzeltens','🟠':'Oranžs','🔴':'Sarkans',
    '🦊':'Lapsa','🐱':'Kaķis','🐶':'Suns','🐉':'Pūķis','🦖':'Dinozaurs','🦕':'Dinozaurs','🦉':'Pūce','🐦‍🔥':'Fēnikss','🪼':'Medūza','🫎':'Alnis',
    '🌿':'Lapa','🍀':'Āboliņš','🪻':'Hiacinte','🪷':'Lotoss','🪾':'Koks','🌌':'Galaktika','🌈':'Varavīksne','🫧':'Burbuļi',
    '☕':'Kafija','🍕':'Pica','🎮':'Spēles','🎧':'Austiņas','📚':'Grāmatas','🪄':'Burvju nūjiņa','🪬':'Amulets','🛜':'Wi-Fi','💻':'Dators','📱':'Telefons',
    '🔥':'Uguns','🏆':'Kauss','💎':'Dimants','👑':'Kronis',
    '🙂':'Smaids','😀':'Priecīgs','😃':'Prieks','😄':'Jautrs','😁':'Plats smaids','😆':'Smiekli','😅':'Uff','😂':'Smieklu asaras','🤣':'Ripo aiz smiekliem','🥲':'Smaids caur asarām','🥹':'Aizkustināts','☺️':'Mīlīgs','😉':'Piemiedz aci','😋':'Garšīgi','😛':'Mēle','😝':'Ķēmojas','🤭':'Aizsedz muti','🤫':'Klusu','😐':'Neitrāls','😶':'Bez vārdiem','🙄':'Acis pret debesīm','😮':'Pārsteigts','😯':'Apklusis','😲':'Šokā','😳':'Samulsis','😦':'Apjucis','😟':'Noraizējies','🙁':'Mazliet bēdīgs','☹️':'Bēdīgs','😢':'Asara','😭':'Raud','😱':'Kliedz','😨':'Nobijies','😰':'Uztraucies','😥':'Atvieglots','😞':'Vīlies','😓':'Sviedri','😩':'Noguris','😫':'Pārguris','😖':'Samocīts','😣':'Izturēt','😠':'Dusmīgs','😡':'Nikns','🤬':'Lamājas','🤠':'Kovbojs','🤓':'Gudrinieks','🥸':'Inkognito','🫣':'Palūr','🫢':'Ak!','🥴':'Apreibis','🤥':'Melis'
  };

  CRITTERS.forEach(function(c) { EMOJI_NAMES[c[0]] = c[1]; });
  // Names for the rest of the catalogue, so every emoji can be found by its name.
  var MORE_NAMES = {'🤧':'Šķauda','🦷':'Zobs','🔭':'Teleskops','🤲':'Plaukstas','🧴':'Krēms','🩼':'Kruķis','🦺':'Veste','💪':'Spēks','🧘':'Joga','🫶':'Sirds rokas','💆':'Masāža','🛌':'Gultā','🏃':'Skrien','🧑‍⚕️':'Mediķis','🌡️':'Termometrs','🤕':'Savainots','🧫':'Petri trauks','🧼':'Ziepes','🦽':'Ratiņkrēsls','👨‍⚕️':'Ārsts','👩‍⚕️':'Ārste','🧑‍🔬':'Zinātnieks','👩‍🔬':'Zinātniece','👨‍🔬':'Laborants','🧯':'Ugunsdzēšamais','🧊':'Ledus','🦠':'Mikrobs','🧵':'Diegs','🧷':'Spraudīte','🧻':'Papīrs','🧽':'Sūklis','🪥':'Zobu birste','🦿':'Protēze','🦾':'Robota roka','💀':'Galvaskauss','👻':'Spoks','😤':'Niknums','😵':'Apdullis','🤪':'Trakulīgs','🧐':'Ar monokli','😏':'Smīns','🥳':'Ballīte','🥶':'Salst','🥵':'Karsti','😈':'Velniņš','👾':'Citplanētietis','😑':'Bez izteiksmes','🙃':'Otrādi','😬':'Saspringts','🫤':'Šķībs','😒':'Neapmierināts','🥺':'Lūdzoši','🫂':'Apskāviens','💤':'Miegs','😔':'Domīgs','🫥':'Neredzams','😍':'Iemīlējies','🥰':'Mīlestība','🤩':'Sajūsmā','😊':'Smaidīgs','😌':'Atvieglots','🤔':'Domā','😇':'Eņģelītis','😜':'Mēle un mirkšķis','🤗':'Apskāviens','😺':'Kaķa smaids','🫨':'Trīc','🫩':'Nogurušas acis','🙂‍↔️':'Krata galvu','🙂‍↕️':'Māj ar galvu','😶‍🌫️':'Miglā','🫰':'Sirsniņa ar pirkstiem','🫱':'Roka pa labi','🫲':'Roka pa kreisi','🌊':'Vilnis','🌪️':'Viesulis','⛈️':'Pērkona negaiss','💥':'Sprādziens','✨':'Dzirkstis','🎯':'Mērķis','💫':'Reibonis','🌟':'Mirdzoša zvaigzne','⭐':'Zvaigzne','🌑':'Jauns mēness','🌕':'Pilns mēness','☄️':'Komēta','🌤️':'Saule aiz mākoņa','🌧️':'Lietus','🌬️':'Vējš','🌋':'Vulkāns','🗻':'Fudzi kalns','💡':'Ideja','🕯️':'Svece','🪔':'Lampiņa','🌠':'Krītoša zvaigzne','🎆':'Salūts','🌀':'Virpulis','🔋':'Baterija','🔌':'Kontakts','🌞':'Saule','🌛':'Mēness seja','🌩️':'Zibens','🎇':'Brīnumsvecīte','🌫️':'Migla','💣':'Bumba','🧨':'Petarde','🛰️':'Satelīts','📟':'Peidžeris','📈':'Grafiks','🧭':'Kompass','🧲':'Magnēts','⚙️':'Zobrats','🪫':'Tukša baterija','🔦':'Lukturis','🫆':'Pirksta nospiedums','🦅':'Ērglis','🦈':'Haizivs','🦌':'Briedis','🦚':'Pāvs','🦑':'Kalmārs','🦜':'Papagailis','🐊':'Krokodils','🐋':'Valis','🐓':'Gailis','🦂':'Skorpions','🐆':'Leopards','🐮':'Govs','🐑':'Aita','🐈':'Kaķis','🐈‍⬛':'Melns kaķis','😸':'Smejošs kaķis','🐻‍❄️':'Leduslācis','🦤':'Dodo','🪿':'Zoss','🪽':'Spārns','🫏':'Ēzelis','🪲':'Vabole','🪱':'Tārps','🦥':'Sliņķis','🦧':'Orangutans','🦣':'Mamuts','🦛':'Nīlzirgs','🦏':'Degunradzis','🐿️':'Vāvere','🌵':'Kaktuss','🌱':'Asns','🍁':'Kļavas lapa','🍂':'Rudens lapas','🌸':'Ķiršu zieds','🌺':'Hibiska zieds','🌻':'Saulespuķe','🌹':'Roze','🪨':'Akmens','🌲':'Egle','🌴':'Palma','🎋':'Bambuss','🌾':'Vārpas','🪸':'Korallis','🍄':'Sēne','🪴':'Podiņa augs','🌍':'Zeme','🏔️':'Kalni','🏕️':'Telts','🏜️':'Tuksnesis','🏞️':'Parks','🌅':'Saullēkts','🌄':'Rīts kalnos','🌁':'Miglaina pilsēta','🌃':'Nakts pilsēta','🐚':'Gliemežvāks','🍃':'Lapas vējā','🌼':'Ziediņš','🐾':'Ķepas','🌥️':'Mākoņains','🌦️':'Saule un lietus','🌨️':'Sniegs','🪵':'Malka','🌳':'Koks','🫚':'Ingvers','🫛':'Zirņu pāksts','🫜':'Bietes','🧋':'Burbuļtēja','🌘':'Dilstošs mēness','🌗':'Pēdējais ceturksnis','🌖':'Dilstošs pilnmēness','🌔':'Augošs pilnmēness','🌓':'Pirmais ceturksnis','🌒':'Augošs mēness','🎸':'Ģitāra','🏂':'Snovbords','🤿':'Niršana','🧩':'Puzle','🎪':'Cirks','🎭':'Teātris','🎨':'Palete','🎵':'Nots','🎺':'Trompete','🥊':'Bokss','🎳':'Boulings','🎱':'Biljards','🏹':'Loks','🔑':'Atslēga','📡':'Antena','🛠️':'Instrumenti','🪓':'Cirvis','🎤':'Mikrofons','📷':'Fotoaparāts','🎁':'Dāvana','🃏':'Džokers','🎲':'Kauliņš','🧸':'Lācītis','👓':'Brilles','🕹️':'Kursorsvira','🏓':'Galda teniss','🏀':'Basketbols','⚽':'Futbols','🎰':'Spēļu automāts','🎬':'Kino','📎':'Saspraude','🪀':'Jojo','🍜':'Nūdeles','🪆':'Matrjoška','🎻':'Vijole','🪭':'Vēdeklis','🪈':'Flauta','🪇':'Marakas','🪉':'Arfa','🪏':'Lāpsta','🫙':'Burka','🧿':'Nazar amulets','🧰':'Instrumentu kaste','🖥️':'Dators','⌨️':'Klaviatūra','🖱️':'Pele'};
  Object.keys(MORE_NAMES).forEach(function(e) { if (!EMOJI_NAMES[e]) EMOJI_NAMES[e] = MORE_NAMES[e]; });

  function getEmojiSection(emoji) {
    var E3 = window.MinkaEmoji3D, id3 = E3 && E3.decode(emoji);
    if (id3) { var it3 = E3.get(id3); if (it3.set === 'noto18') return 'new18'; if (!it3.e) return it3.set; emoji = it3.e; }
    var keys = ['med','mood','energy','animals','nature','stuff','rare'];
    for (var i = 0; i < keys.length; i++) {
      if ((EMOJI_BY_SECTION[keys[i]] || []).indexOf(emoji) !== -1) return keys[i];
    }
    return 'all';
  }

  function getEmojiName(emoji) {
    var E3 = window.MinkaEmoji3D, id = E3 && E3.decode(emoji);
    if (id) return E3.get(id).label;
    return EMOJI_NAMES[emoji] || 'Emoji';
  }

  function getVisibleEmojiList() {
    var source = EMOJI_BY_SECTION[_activeTab] || EMOJI_BY_SECTION.all;
    var q = String(_emojiQuery || '').trim().toLowerCase();
    if (!q) return source;
    return source.filter(function(e) {
      return e.indexOf(q) !== -1 ||
        getEmojiName(e).toLowerCase().indexOf(q) !== -1 ||
        (SECTION_TITLES[getEmojiSection(e)] || '').toLowerCase().indexOf(q) !== -1;
    });
  }

  /* ── One grid, the look chosen after ───────────────────────────────────
     The grid is the catalogue by category (chips that wrap), plus Emoji 18
     (Noto 3D pictures only) and the Roji and Baloni pictures. The look of the
     chosen emoji is picked under the preview: Fluent (the font, moves on
     hover), Noto 3D, Noto (the classic one, moves on hover), or the font as
     system / black / white. The grid shows the emoji in the chosen look. */
  var _style = 'fluent';                     // 'fluent' | 'noto' | 'notoanim'
  var OWN_SETS = { roji: 'Roji', balloon: 'Baloni' };
  function e3() { return window.MinkaEmoji3D || null; }
  // One catalogue emoji in a look (null: not in that look).
  function styled(e, style) {
    style = style || _style;
    if (style === 'fluent') return e;
    var E3 = e3(); return E3 && E3.styled ? E3.styled(style, e) : null;
  }
  // The plain emoji behind a value (a Noto picture's emoji), or null for a
  // picture that has none in the font (Roji, Baloni, Emoji 18).
  function plainOf(v) {
    var E3 = e3(), id = v && E3 ? E3.decode(v) : null;
    if (!id) return v || null;
    var it = E3.get(id);
    return it && it.e && it.set !== 'noto18' ? it.e : null;
  }
  function styleOf(v) {
    var E3 = e3(), id = v && E3 ? E3.decode(v) : null, it = id && E3.get(id);
    return it ? it.set : 'fluent';
  }
  function categories() {
    var E3 = e3(), list = SECTIONS.slice();
    if (E3 && E3.list('noto18').length) list.splice(1, 0, { id: 'new18', label: '🫫', title: 'Jaunie (18)', isNew: true, pic: 'noto18' });
    Object.keys(OWN_SETS).forEach(function (set) { if (E3 && E3.list(set).length) list.push({ id: set, title: OWN_SETS[set], pic: set }); });
    return list;
  }
  function categoryList(k) {
    var E3 = e3();
    if (OWN_SETS[k] || k === 'new18') return E3 ? E3.list(k === 'new18' ? 'noto18' : k).map(function (it) { return E3.encode(it.id); }) : [];
    return (EMOJI_BY_SECTION[k] || []).map(function (e) { return styled(e); }).filter(Boolean);
  }
  // A category chip's icon: the picture set's first one, or the glyph in the chosen look.
  function iconHtml(sec) {
    var E3 = e3(), id = null;
    if (sec.pic && E3) { var first = E3.list(sec.pic)[0]; id = first && first.id; }
    else if (_style !== 'fluent' && E3) { var v = styled(sec.label); id = v && E3.decode(v); }
    return id ? '<img class="mkp-tab-pic" src="' + E3.url(id, 128) + '" alt="">' : sec.label;
  }
  function buildCategoryChips() {
    return categories().map(function (sec) {
      return '<button type="button" class="mkp-chip' + (_activeTab === sec.id ? ' is-on' : '') + '" data-tab="' + sec.id + '" aria-pressed="' + (_activeTab === sec.id) + '">' +
        '<span class="mkp-chip-ico">' + iconHtml(sec) + '</span><span>' + sec.title + '</span>' +
        (sec.isNew ? '<i class="mkp-new-dot" title="Jaunums"></i>' : '') + '</button>';
    }).join('');
  }
  function emojiButtonHtml(e, workerLvl, currentEmoji) {
    var locked = !window.MinkaDaybook && LOCKED[e] && workerLvl < LOCKED[e].lvl;
    var isSelected = e === currentEmoji;
    var cls = 'mkp-emoji-btn' + (isSelected ? ' mkp-selected' : '') + (locked ? ' mkp-locked' : '');
    if (locked) {
      return '<button class="' + cls + '" data-emoji="' + e + '" data-locked="1" title="Nepieciešams ' + LOCKED[e].label + '">' +
        '<span class="mkp-lock-emoji">' + e + '</span>' +
        '<span class="mkp-lock-badge">' + LOCKED[e].label + '</span>' +
      '</button>';
    }
    var pic = window.MinkaEmoji3D && window.MinkaEmoji3D.html(e);
    return '<button class="' + cls + (pic ? ' mkp-e3d' : '') + '" data-emoji="' + e + '" title="' + getEmojiName(e) + '">' + (pic || e) + '</button>';
  }

  function buildEmojiGroupsHtml(workerLvl, currentEmoji) {
    var q = String(_emojiQuery || '').trim().toLowerCase();
    // "Visi", and any search, go through every group; a chip shows its own.
    var keys = (_activeTab === 'all' || q) ? categories().filter(function (c) { return c.id !== 'all'; }).map(function (c) { return c.id; }) : [_activeTab];
    var titles = {}; categories().forEach(function (c) { titles[c.id] = c.id === 'new18' ? 'Jaunie Emoji 18' : c.title; });
    var html = '';
    keys.forEach(function(k) {
      var title = titles[k] || SECTION_TITLES[k] || k;
      var list = categoryList(k).filter(function(e) {
        if (!q) return true;
        return e.indexOf(q) !== -1 ||
          getEmojiName(e).toLowerCase().indexOf(q) !== -1 ||
          title.toLowerCase().indexOf(q) !== -1;
      });
      if (!list.length) return;
      html += '<section class="mkp-group" data-group="' + k + '">' +
        '<h5>' + title + '</h5>' +
        '<div class="mkp-grid">' +
          list.map(function(e) { return emojiButtonHtml(e, workerLvl, currentEmoji); }).join('') +
        '</div>' +
      '</section>';
    });
    return html || '<div class="mkp-empty">Nekas nav atrasts</div>';
  }

  /* The grid: a page per tab (and search) is built once and kept, so switching tabs
     does not build and lay out hundreds of colour glyphs again; one set of listeners
     on the whole grid (delegated); the preview follows the pointer once a frame. */
  function showGridPage(left, workerLvl) {
    var q = String(_emojiQuery || '').trim().toLowerCase(), key = _style + '|' + _activeTab + '|' + q + '|' + workerLvl;
    var pages = left.__pages || (left.__pages = {}), page = pages[key];
    if (!page) {
      page = document.createElement('div'); page.className = 'mkp-grid-page';
      page.innerHTML = buildEmojiGroupsHtml(workerLvl, _selectedEmoji);
      pages[key] = page;
      var keys = Object.keys(pages); if (keys.length > 12) delete pages[keys[0]];
    }
    if (left.firstChild !== page) {
      left.textContent = ''; left.appendChild(page); left.scrollTop = 0;
      if ((document.documentElement.getAttribute('data-motion') || 'full') === 'full') { page.classList.remove('mkp-in'); void page.offsetWidth; page.classList.add('mkp-in'); }
    }
    markSelected(page, _selectedEmoji);
  }
  function markSelected(root, e) {
    var btns = root.querySelectorAll('.mkp-emoji-btn');
    for (var i = 0; i < btns.length; i++) {
      var on = !!e && btns[i].getAttribute('data-emoji') === e;
      if (btns[i].classList.contains('mkp-selected') !== on) btns[i].classList.toggle('mkp-selected', on);
    }
  }
  function bindGrid(left, onPreview, onPick) {
    if (left.__mkpBound) return;
    left.__mkpBound = true;
    var raf = 0, want = null, shown = null;
    function preview(e) {
      want = e;
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; if (want !== shown) { shown = want; onPreview(want); } });
    }
    function button(ev) { var b = ev.target && ev.target.closest ? ev.target.closest('.mkp-emoji-btn') : null; return b && left.contains(b) ? b : null; }
    left.addEventListener('mouseover', function (ev) { var b = button(ev); if (b && !b.classList.contains('mkp-locked')) preview(b.getAttribute('data-emoji')); });
    left.addEventListener('mouseleave', function () { preview(_selectedEmoji); });
    left.addEventListener('click', function (ev) {
      var b = button(ev); if (!b) return;
      ev.stopPropagation();
      if (b.classList.contains('mkp-locked')) { b.classList.add('mkp-lock-flash'); setTimeout(function () { b.classList.remove('mkp-lock-flash'); }, 500); return; }
      var e = b.getAttribute('data-emoji'); shown = e; onPick(e);
    });
  }
  // The colour font comes in pieces; the picker's pieces are fetched as it opens, so a
  // tab shows its emoji at once instead of them popping in one piece after another.
  var _pickerFontWarm = false;
  function warmPickerFont() {
    if (_pickerFontWarm || !document.fonts || !document.fonts.load) return;
    _pickerFontWarm = true;
    var all = Object.keys(EMOJI_BY_SECTION).map(function (k) { return EMOJI_BY_SECTION[k].join(''); }).join('');
    var run = function () { document.fonts.load('26px "Fluent Emoji Color"', all).catch(function () {}); };
    if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 1200 }); else setTimeout(run, 150);
  }

  // ── STATE ────────────────────────────────────────────────────────────────────
  var _data = {};
  var _activeWorker = null;
  var _selectedEmoji = null;
  var _activeTab = 'all';
  var _lookHook = null;
  var _emojiQuery = '';
  var _emojiSearchTimer = 0;
  var _hookedCards = new WeakSet();
  function getPerfMode() {
    var root = document.documentElement;
    return (root && root.getAttribute('data-performance')) || (root && root.classList.contains('mk-low-spec') ? 'low' : 'high');
  }

  // ── GIST ─────────────────────────────────────────────────────────────────────
  var emojiReadPending = false, emojiReadAgain = false;
  var emojiWriteVersion = 0;
  var emojiWritesPending = 0;
  var emojiWriteQueue = Promise.resolve();

  function applyRemoteEmoji(raw, version) {
    if (version !== emojiWriteVersion || emojiWritesPending) return;
    var next = sanitizeEmojiMap(raw);
    var keys = Object.keys(next);
    if (keys.length === Object.keys(_data).length && keys.every(function(key) { return next[key] === _data[key]; })) return;
    _data = next;
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(_data));
      localStorage.removeItem('minka_emoji_v1');
    } catch(e) {}
    if (!document.hidden) refreshAllCards();
  }

  async function emojiRequest(send, parseJson) {
    var controller = new AbortController(), timer;
    var deadline = new Promise(function(_resolve, reject) {
      timer = setTimeout(function() { controller.abort(); reject(new Error('Emoji request timed out')); }, 20000);
    });
    var request = Promise.resolve().then(function() { return send(controller.signal); }).then(function(r) {
      if (!r.ok) throw Object.assign(new Error('Emoji request failed'), { status: r.status });
      return parseJson ? r.json() : r;
    });
    try { return await Promise.race([request, deadline]); }
    finally { clearTimeout(timer); }
  }

  async function loadFromGist() {
    if (document.hidden || emojiReadPending || emojiWritesPending) return;
    emojiReadPending = true;
    var version = emojiWriteVersion;
    try {
      if (hasApiAuth()) {
        try {
          var apiJson = await emojiRequest(function(signal) { return window.MinkaApi.apiFetch('/api/emoji', { signal: signal }); }, true);
          if (apiJson && typeof apiJson === 'object' && !Array.isArray(apiJson)) {
            applyRemoteEmoji(apiJson, version);
            return;
          }
        } catch(e) {}
      }
      if (!GIST_ID) return;
      try {
        var h = { 'Accept': 'application/vnd.github+json' };
        if (GIST_TOKEN) h['Authorization'] = 'Bearer ' + GIST_TOKEN;
        var j = await emojiRequest(function(signal) { return fetch('https://api.github.com/gists/' + GIST_ID + '?_=' + Date.now(), { headers: h, cache: 'no-store', signal: signal }); }, true);
        var raw = j.files && j.files[GIST_FILE] && j.files[GIST_FILE].content;
        if (raw) {
          applyRemoteEmoji(JSON.parse(raw), version);
        }
      } catch(e) {}
    } finally {
      emojiReadPending = false;
      if (emojiReadAgain) { emojiReadAgain = false; loadFromGist(); }
    }
  }


  function saveToGist(workerName) {
    emojiWriteVersion++;
    emojiWritesPending++;
    // Persist the click immediately, even while an earlier network save waits.
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(_data));
      localStorage.removeItem('minka_emoji_v1');
    } catch(e) {}
    var save = emojiWriteQueue.then(function() { return saveToGistRemote(workerName); });
    emojiWriteQueue = save.catch(function() {});
    return save.finally(function() { emojiWritesPending--; });
  }

  async function saveToGistRemote(workerName) {
    if (hasApiAuth() && workerName) {
      try {
        var apiRes = await emojiRequest(function(signal) { return window.MinkaApi.apiFetch('/api/emoji', {
          method: 'POST', signal: signal,
          json: { worker: workerName, emoji: _data[workerName] || null, mediaSession: window.MinkaCardLock ? window.MinkaCardLock.token() : undefined }
        }); }, false);
        if (apiRes.ok) {
          setTimeout(loadFromGist, 150);
          return 'github';
        }
        return 'error';
      } catch(e) {
        // PIN-protected card (card-lock.js): the saved emoji comes back.
        if (e && e.status === 423) {
          if (window.MinkaCardLock) window.MinkaCardLock.refused(workerName);
          setTimeout(loadFromGist, 150);
          return 'error';
        }
        return 'error';
      }
    }
    if (!GIST_ID) return 'local';
    if (!GIST_TOKEN) return 'github-read';
    try {
      var r = await emojiRequest(function(signal) { return fetch('https://api.github.com/gists/' + GIST_ID, {
        method: 'PATCH', signal: signal,
        headers: { 'Accept':'application/vnd.github+json','Authorization':'Bearer '+GIST_TOKEN,'Content-Type':'application/json' },
        body: JSON.stringify({ files: { [GIST_FILE]: { content: JSON.stringify(_data, null, 2) } } })
      }); }, false);
      return r.ok ? 'github' : 'error';
    } catch(e) { return 'error'; }
  }

  function loadLocal() {
    try {
      var s = localStorage.getItem(LOCAL_KEY) || localStorage.getItem('minka_emoji_v1');
      if (s) _data = sanitizeEmojiMap(JSON.parse(s));
    } catch(e) {}
  }

  // ── WORKER LVL ───────────────────────────────────────────────────────────────
  function getWorkerLvl(name) {
    if (!window.MinkaLevels || !window.MinkaLevels.buildAllTimeStats) return 1;
    try {
      var stats = window.MinkaLevels.buildAllTimeStats();
      var ws = window.MinkaLevels.findWorkerStats
        ? window.MinkaLevels.findWorkerStats(stats, name)
        : stats[name];
      if (!ws || !ws.levelData) return 1;
      return ws.levelData.current.lvl || 1;
    } catch(e) { return 1; }
  }

  function isUnlocked(emoji, workerName) {
    if(window.MinkaDaybook)return true;
    if (!LOCKED[emoji]) return true;
    return getWorkerLvl(workerName) >= LOCKED[emoji].lvl;
  }

  // ── CARD UPDATES ─────────────────────────────────────────────────────────────
  function refreshAllCards() {
    if(window.parent!==window)window.parent.postMessage({type:"minka-personal-emoji-updated"},location.origin);
    // the mood card reads the emoji from the cards: after they are painted, it refreshes too
    setTimeout(function () { document.dispatchEvent(new CustomEvent('minka:personal-emoji')); }, 0);
    document.querySelectorAll('.card[data-worker]').forEach(function(card) {
      updateCardEmoji(card, card.getAttribute('data-worker'));
    });
    document.querySelectorAll('.duty-block[data-worker]').forEach(function(b) {
      updateSideEmoji(b, b.getAttribute('data-worker'));
    });
  }

  // override: paint this emoji instead of the saved one (the Emoji tab's live preview)
  function updateCardEmoji(card, name, override) {
    var emoji = arguments.length > 2 ? (override || null) : (safeEmoji(_data[name]) || null);
    var meta = card.querySelector('.mk-mid-meta-emoji');
    if (meta) {
      var initials = String(name || '').trim().split(/\s+/).slice(0, 2).map(function(part) { return part.charAt(0); }).join('').toUpperCase();
      var glyph = emoji || initials;
      meta.classList.toggle('is-initials', !emoji);
      meta.setAttribute('data-mk-emoji-home', glyph);
      var fly = meta.querySelector('.mk-mid-meta-emoji-fly');
      if (fly) paintEmoji(fly, glyph);
      // a large emoji is kept inside the card for the new glyph's own size
      if (card.classList && card.classList.contains('mk-emoji-zs') && typeof window.mkFitEmojiInside === 'function') {
        if (card.__emojiFit) cancelAnimationFrame(card.__emojiFit);
        card.__emojiFit = requestAnimationFrame(function () { card.__emojiFit = 0; window.mkFitEmojiInside(card); });
      }
    }
    var bgEl = card.querySelector('.mk-mid-bg-emoji');
    if (bgEl && emoji && typeof window !== 'undefined' && window.MinkaEmoji3D && (window.MinkaEmoji3D.decode(emoji) || bgEl.hasAttribute('data-mk-emoji'))) paintEmoji(bgEl, emoji, true);
    var shiftIcons = card.querySelector('.shift-icons');
    var midEl = card.querySelector('.mk-mid-person-emoji');
    var statusRail = card.querySelector('.mk-mid-status-icons');
    var el = card.querySelector('.mk-emoji-badge');

    if (statusRail) {
      if (emoji) {
        if (!midEl) {
          midEl = document.createElement('span');
          midEl.className = 'mk-mid-person-emoji';
          midEl.setAttribute('data-mk-emoji-click', '1');
          statusRail.insertBefore(midEl, statusRail.firstChild);
        }
        paintEmoji(midEl, emoji);
      } else if (midEl) {
        midEl.remove();
      }
      if (shiftIcons) shiftIcons.style.display = '';
      return;
    }

    if (!emoji) {
      if (el) el.remove();
      if (shiftIcons) shiftIcons.style.display = '';
      return;
    }

    if (shiftIcons) shiftIcons.style.display = '';

    if (!el) {
      el = document.createElement('span');
      el.className = 'mk-emoji-badge';
      el.setAttribute('data-mk-emoji-click', '1');
      var si = card.querySelector('.shift-icons');
      if (si) {
        si.insertBefore(el, si.firstChild);
      } else {
        var topDiv = card.querySelector('.card-top');
        if (topDiv) topDiv.appendChild(el);
      }
    }
    paintEmoji(el, emoji);
  }

  /* The chosen emoji's colour for the window (M3 dynamic colour): the emoji is drawn once
     into a tiny canvas and its saturated pixels averaged; cached per emoji. Grey or purple
     emoji leave the window neutral. */
  var _seedCache = Object.create(null), _tintRun = 0;
  function emojiSeed(e) {
    if (!e) return Promise.resolve(null);
    if (_seedCache[e] !== undefined) return Promise.resolve(_seedCache[e]);
    var E3 = window.MinkaEmoji3D, id3 = E3 && E3.decode(e), S = 28;
    var read = function (paint) {
      try {
        var c = document.createElement('canvas'); c.width = c.height = S;
        var g = c.getContext('2d', { willReadFrequently: true }); paint(g);
        var d = g.getImageData(0, 0, S, S).data, r = 0, gg = 0, b = 0, w = 0;
        for (var i = 0; i < d.length; i += 4) {
          var a = d[i + 3] / 255; if (a < .5) continue;
          var mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]), sat = mx ? (mx - mn) / mx : 0;
          if (sat < .28 || mx < 60) continue;
          var k = a * sat * sat; r += d[i] * k; gg += d[i + 1] * k; b += d[i + 2] * k; w += k;
        }
        if (w < 3) return null;
        r /= w; gg /= w; b /= w;
        var M = Math.max(r, gg, b), N = Math.min(r, gg, b), h = 0, dd = M - N;
        if (dd) h = (M === r ? ((gg - b) / dd + 6) % 6 : M === gg ? (b - r) / dd + 2 : (r - gg) / dd + 4) * 60;
        if (h > 228 && h < 330) return null;               // never a purple window
        return 'rgb(' + [r, gg, b].map(Math.round).join(',') + ')';
      } catch (_e) { return null; }
    };
    var done = function (v) { _seedCache[e] = v; return v; };
    if (id3) return new Promise(function (ok) {
      var im = new Image(); im.onload = function () { ok(done(read(function (g) { g.drawImage(im, 0, 0, S, S); }))); }; im.onerror = function () { ok(done(null)); };
      im.src = E3.url(id3, 128);
    });
    var font = '22px "Fluent Emoji Gaps","Fluent Emoji Color","Apple Color Emoji","Segoe UI Emoji",sans-serif';
    var ready = document.fonts && document.fonts.load ? document.fonts.load(font, e).catch(function () {}) : Promise.resolve();
    return ready.then(function () { return done(read(function (g) { g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, S / 2, S / 2 + 1); })); });
  }
  function tintWindow(e) {
    var modal = document.getElementById('worker-modal'); if (!modal) return;
    var run = ++_tintRun;
    emojiSeed(e).then(function (rgb) {
      if (run !== _tintRun) return;
      if (rgb) { modal.style.setProperty('--emo-seed', rgb); modal.classList.add('emo-tinted'); }
      else modal.classList.remove('emo-tinted');
    });
  }

  // An emoji into an element: a 3D emoji picture (js/emoji3d.js) or the text, as before.
  function paintEmoji(el, value, big) {
    var E3 = typeof window !== 'undefined' && window.MinkaEmoji3D;
    // The same emoji, maybe with its still frame: left as it is (rewriting it dropped the frame,
    // and the font's glyph showed until the frame module's next check, 5 s later).
    if (!(E3 && E3.decode(value)) && el.textContent === value && Array.prototype.every.call(el.children, function (c) { return c.classList.contains('mk-emoji-film-box'); })) return;
    // A still Fluent frame (emoji-hover-animation) hides the glyph with a transparent text
    // colour; a new emoji written here drops that frame, so the colour goes with it
    // (else the next emoji stayed invisible). The module adds a frame again if it needs one.
    if (el.style && /transparent|rgba\(0, 0, 0, 0\)/.test(el.style.color + el.style.getPropertyValue('-webkit-text-fill-color'))) {
      ['color', '-webkit-text-fill-color', '--mk-anim-frames', '--mk-anim-dur'].forEach(function (k) { el.style.removeProperty(k); });
    }
    if (E3 && E3.decode(value)) E3.paint(el, value, big);
    else { if (el.hasAttribute && el.hasAttribute('data-mk-emoji')) el.removeAttribute('data-mk-emoji'); if (el.textContent !== value || el.children.length) el.textContent = value; }
  }

  function updateSideEmoji(block, name) {
    var emoji = safeEmoji(_data[name]) || null;
    var el = block.querySelector('.mk-emoji-side');
    var initials = block.querySelector('.mk-side-initials');
    if (!emoji) {
      if (el) el.remove();
      if (initials && initials.hidden) initials.hidden = false;
      return;
    }
    if (initials && !initials.hidden) initials.hidden = true;
    if (!el) {
      el = document.createElement('span');
      el.className = 'mk-emoji-side';
      if (block.style.position !== 'relative') block.style.position = 'relative';
      var sideIconRail = block.querySelector('.mk-side-icon-rail');
      var sideNameRow = block.querySelector('.mk-side-name-row');
      if (sideIconRail) sideIconRail.insertBefore(el, sideIconRail.firstChild);
      else if (sideNameRow) sideNameRow.appendChild(el);
      else block.appendChild(el);
    }
    paintEmoji(el, emoji);
  }

  // ── HOOK CARDS ───────────────────────────────────────────────────────────────
  function hookNewCards() {
    document.querySelectorAll('.card[data-worker]').forEach(function(card) {
      if (_hookedCards.has(card)) return;
      _hookedCards.add(card);
      if (!card.classList.contains('mk-mid-card')) card.style.position = 'relative';
      var btn = card.querySelector('.mk-emoji-edit-btn');
      /* Vidus kartītēm zīmuļa pogas vairs nav — emoji maina, uzspiežot uz pašas
         emoji joslas ailē (data-mk-emoji-click). */
      if (!btn && !card.classList.contains('mk-mid-card')) {
        btn = document.createElement('button');
        btn.className = 'mk-emoji-edit-btn';
        btn.title = 'Mainīt emoji';
        btn.setAttribute('aria-label', 'Mainīt emoji');
        /* Zīmulis, nevis ✨: apaļa, tikko manāma stikla poga saka “šo var
           rediģēt”, kamēr zvaigznītes izskatījās pēc dekora. */
        btn.innerHTML = '<svg class="mk-emoji-edit-ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';
        btn.setAttribute('data-mk-edit', '1');
        if (card.classList.contains('mk-mid-card')) {
          var rail = card.querySelector('.mk-mid-status-icons');
          if (rail) {
            btn.className += ' mk-mid-emoji-edit';
            rail.appendChild(btn);
          } else {
            btn.style.cssText = 'position:absolute;bottom:22px;right:4px;z-index:10;';
            card.appendChild(btn);
          }
        } else {
          btn.style.cssText = 'position:absolute;bottom:22px;right:4px;z-index:10;';
          card.appendChild(btn);
        }
      }
      updateCardEmoji(card, card.getAttribute('data-worker'));

      // No hover animation here: emoji updates stay static for low CPU/GPU usage.
    });
    document.querySelectorAll('.duty-block[data-worker]').forEach(function(b) {
      updateSideEmoji(b, b.getAttribute('data-worker'));
    });
  }

  document.addEventListener('click', function(e) {
    // Edit button click
    if (e.target.closest && e.target.closest('[data-mk-edit]')) {
      e.stopPropagation(); e.preventDefault();
      var card = e.target.closest('.card[data-worker]');
      if (card) openPicker(card.getAttribute('data-worker'), card);
      return;
    }
    // Emoji badge click
    if (e.target.closest && e.target.closest('[data-mk-emoji-click]')) {
      e.stopPropagation(); e.preventDefault();
      var card = e.target.closest('.card[data-worker]');
      if (card) openPicker(card.getAttribute('data-worker'), card);
      return;
    }
    // Context menu close
    var cm = document.getElementById('mk-ctx-menu');
    if (cm && !cm.contains(e.target)) closeCtxMenu();
  }, true);

  // Right-click OR long-press on card → context menu
  document.addEventListener('contextmenu', function(e) {
    var card = e.target.closest && e.target.closest('.card[data-worker]');
    if (!card) return;
    e.preventDefault();
    showCtxMenu(card.getAttribute('data-worker'), card, e.clientX, e.clientY);
  });

  // ── CONTEXT MENU ─────────────────────────────────────────────────────────────
  function showCtxMenu(workerName, card, x, y) {
    closeCtxMenu(true);
    var cm = document.createElement('div');
    cm.id = 'mk-ctx-menu';
    var emoji = safeEmoji(_data[workerName]) || null;
    cm.innerHTML =
      '<div class="mk-ctx-item" data-mk-ctx-emoji="1">✨ ' + (emoji ? 'Mainīt emoji' : 'Pievienot emoji') + '</div>' +
      (emoji ? '<div class="mk-ctx-item mk-ctx-remove" data-mk-ctx-remove="1">🗑️ Noņemt emoji</div>' : '') +
      '<div class="mk-ctx-sep"></div>' +
      '<div class="mk-ctx-label">' + escapeHtml(workerName.split(' ')[0] || '') + '</div>';

    var vw = window.innerWidth, vh = window.innerHeight;
    var cx = Math.min(x, vw - 160), cy = Math.min(y, vh - 100);
    cm.style.cssText = 'position:fixed;left:' + cx + 'px;top:' + cy + 'px;z-index:99998;';
    document.body.appendChild(cm);
    // An M3 menu opens out of the point that was clicked.
    cm._origin = { left: x - 4, top: y - 4, width: 8, height: 8 };
    if (window.MinkaMotion) window.MinkaMotion.openSurface(cm, { key: 'ctx-menu', origin: cm._origin });

    cm.querySelector('[data-mk-ctx-emoji]').addEventListener('click', function(e) {
      e.stopPropagation();
      closeCtxMenu(true);
      openPicker(workerName, card);
    });
    var rmv = cm.querySelector('[data-mk-ctx-remove]');
    if (rmv) rmv.addEventListener('click', async function(e) {
      e.stopPropagation();
      closeCtxMenu();
      delete _data[workerName];
      refreshAllCards();
      await saveToGist(workerName);
    });
  }

  function closeCtxMenu(instant) {
    var cm = document.getElementById('mk-ctx-menu');
    if (!cm) return;
    if (instant === true || !window.MinkaMotion) { cm.remove(); return; }
    if (cm._closing) return;
    cm._closing = true;
    cm.style.pointerEvents = 'none';
    window.MinkaMotion.closeSurface(cm, { key: 'ctx-menu', origin: cm._origin }, function () { cm.remove(); });
  }

  /* The Emoji tab's preview: a still copy of the person's own card (its look, layout and
     size as they are), small, showing the emoji under the pointer or the chosen one, at
     the chosen size. Rebuilt with the tab; the copy is outside the roster (no data-worker). */
  var _live = null;
  function liveCard(container, name) {
    _live = null;
    var holder = container.querySelector('.mkp-modal-preview'); if (!holder) return null;
    var src = Array.prototype.filter.call(document.querySelectorAll('.card.mk-mid-card[data-worker]'), function (c) { return c.getAttribute('data-worker') === name && !c.closest('.mk-skin-preview-list'); })[0];
    // its own size, not as drawn: in a layout's wall (corridor.js) the card is turned and set back,
    // and its drawn box would give the copy the wrong shape
    var r = src && (src.offsetWidth && src.offsetHeight ? { width: src.offsetWidth, height: src.offsetHeight } : src.getBoundingClientRect()); if (!r || !r.width || !r.height) return null;
    var wrap = document.createElement('div'); wrap.id = 'grafiks-list'; wrap.className = 'grid-view mk-skin-preview-list mkp-live';
    var c = src.cloneNode(true);
    c.removeAttribute('data-worker'); c.removeAttribute('id');
    ['--cs', '--cor-x', '--cyo', '--cz', '--cry', '--crx', '--crz', '--cin', '--chz', '--chry', 'z-index'].forEach(function (p) { c.style.removeProperty(p); });
    c.classList.remove('mk-cor-hot', 'mk-cor-fresh');
    c.querySelectorAll('[id],[data-worker]').forEach(function (el) { el.removeAttribute('id'); el.removeAttribute('data-worker'); });
    c.querySelectorAll('.mk-card-addon-portaled').forEach(function (el) { el.classList.remove('mk-card-addon-portaled'); });
    c.querySelectorAll('button,input,select,textarea,a').forEach(function (el) { var sp = document.createElement('span'); sp.className = el.className; sp.innerHTML = el.innerHTML; el.replaceWith(sp); });
    // exactly its own size: the grid's minimum height (bundle.css .card min-height) would stretch a
    // card smaller than it (a layout's wall draws them smaller)
    ['position:absolute', 'left:0', 'top:0', 'margin:0', 'transform-origin:0 0', 'pointer-events:none', 'min-height:0', 'max-height:none', 'aspect-ratio:auto'].forEach(function (d) { var i = d.indexOf(':'); c.style.setProperty(d.slice(0, i), d.slice(i + 1), 'important'); });
    c.style.setProperty('width', r.width + 'px', 'important'); c.style.setProperty('height', r.height + 'px', 'important');
    var stage = document.createElement('div'); stage.className = 'mkp-live-stage'; stage.style.aspectRatio = r.width + ' / ' + r.height;
    wrap.appendChild(c); stage.appendChild(wrap);
    var label = holder.querySelector('.mkp-preview-label'); if (label) { label.textContent = 'Tā izskatīsies'; label.after(stage); } else holder.prepend(stage);
    // as big as the column allows in both directions: the name box and hint stay in sight
    // A short column gives way in order (holder data-fit, CSS): the heading, the drag hint,
    // the emoji's name, the look's labels; the card and the look tiles stay.
    var fit = function () {
      var room = holder.clientWidth - 44, want = Math.min(150, room), side = 0;
      for (var lvl = 0; lvl <= 4; lvl++) {
        if (holder.dataset.fit !== String(lvl)) holder.dataset.fit = lvl;
        var other = 0; Array.prototype.forEach.call(holder.children, function (ch) { if (ch !== stage && ch.getClientRects().length) other += ch.offsetHeight + 10; });
        side = Math.floor(Math.min(room, (holder.clientHeight - other - 8) * r.width / r.height));
        if (side >= want) break;
      }
      side = Math.max(96, side);
      if (stage.style.width !== side + 'px') stage.style.width = side + 'px';
      c.style.setProperty('transform', 'scale(' + (side / r.width).toFixed(4) + ')', 'important');
    };
    requestAnimationFrame(fit);
    if (container.__liveRO) container.__liveRO.disconnect();
    container.__liveRO = window.ResizeObserver ? new ResizeObserver(function () { fit(); }) : null;
    if (container.__liveRO) container.__liveRO.observe(holder);
    // Place the emoji: drag it on the preview (a card with a layout); the Original card has
    // fixed places, so it points to the layouts instead.
    var part = c.querySelector('[data-wf-part="emoji"]'), hint = document.createElement('div'); hint.className = 'mkp-live-hint';
    if (part && typeof window.mkSetEmojiPlace === 'function') {
      hint.textContent = 'Velc emoji, lai noliktu to, kur gribi';
      part.style.setProperty('pointer-events', 'auto', 'important'); part.classList.add('mkp-live-drag');
      var drag = null;
      var at = function (ev) { var cr = c.getBoundingClientRect(); return [Math.max(6, Math.min(94, (ev.clientX - cr.left) / cr.width * 100)), Math.max(6, Math.min(94, (ev.clientY - cr.top) / cr.height * 100))]; };
      part.addEventListener('pointerdown', function (ev) { if (ev.button !== 0) return; ev.preventDefault(); ev.stopPropagation(); drag = ev.pointerId; part.style.removeProperty('translate'); try { part.setPointerCapture(ev.pointerId); } catch (_e) {} part.classList.add('is-dragging'); });
      part.addEventListener('pointermove', function (ev) { if (drag !== ev.pointerId) return; var p = at(ev); part.style.setProperty('--wf-x', p[0].toFixed(1) + '%'); part.style.setProperty('--wf-y', p[1].toFixed(1) + '%'); });
      var drop = function (ev) { if (drag !== ev.pointerId) return; drag = null; part.classList.remove('is-dragging'); var p = at(ev); window.mkSetEmojiPlace(name, p[0], p[1]); if (typeof window.mkFitEmojiInside === 'function') requestAnimationFrame(function () { window.mkFitEmojiInside(c); }); };
      part.addEventListener('pointerup', drop); part.addEventListener('pointercancel', drop);
    } else {
      // The original card has the emoji's own fixed place and size: said here, and the way on.
      hint.classList.add('is-note');
      hint.innerHTML = '<span>Šajā izskatā emoji nevar palielināt un pārvietot.</span><button type="button">Mainīt izskatu</button>';
      hint.querySelector('button').addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (typeof window.showModalView === 'function') { window.showModalView('skin'); setTimeout(function () { var t = document.querySelector('[data-org-tab="layout"]'); if (t) t.click(); }, 700); }
      });
    }
    stage.after(hint);
    /* The emoji's look on the card, under the preview: Fluent (the font, moves on
       hover), Noto 3D (new), Noto (classic, moves on hover), and the font as system /
       black / white. Each sample is the emoji being tried in that look; a look it has
       no version in is off (Roji or Baloni have no font version, Emoji 18 only Noto 3D).
       A picture look changes the emoji itself (and the grid, through _lookHook). */
    var LOOKS = [['', 'Fluent', ''], ['noto', 'Noto 3D', ''], ['notoanim', 'Noto', ''], ['s', 'Sistēmas', 'mk-emoji-sys'], ['b', 'Melns', 'mk-emoji-black'], ['w', 'Balts', 'mk-emoji-white']];
    var PIC_LOOK = { noto: 1, notoanim: 1 };
    var look = null, paintLook = function () {};
    if (typeof window.mkSetEmojiLook === 'function') {
      Array.prototype.forEach.call(holder.querySelectorAll('.mkp-look'), function (x) { x.remove(); });
      look = document.createElement('div'); look.className = 'mk-emoji-style mkp-look'; look.setAttribute('role', 'group'); look.setAttribute('aria-label', 'Emoji izskats kartītē');
      look.innerHTML = LOOKS.map(function (o) { return '<button type="button" data-emoji-look="' + o[0] + '"' + (PIC_LOOK[o[0]] ? ' title="Google Noto (Apache 2.0' + (o[0] === 'notoanim' ? ', kustība CC BY 4.0' : '') + ')"' : '') + '><span class="mk-emoji-style-sample ' + o[2] + '" aria-hidden="true"></span><b>' + o[1] + '</b></button>'; }).join('');
      holder.appendChild(look);
      var E3L = window.MinkaEmoji3D;
      paintLook = function (v) {
        var base = v ? plainOf(v) : '😺', cur = styleOf(v), fontLook = window.mkGetEmojiLook(name) || '';
        if (cur === 'noto18') cur = 'noto';                  // the new ones are Noto 3D pictures
        look.querySelectorAll('[data-emoji-look]').forEach(function (b) {
          var k = b.dataset.emojiLook, sample = b.querySelector('.mk-emoji-style-sample');
          var val = PIC_LOOK[k] ? (base ? styled(base, k) : (cur === k ? v : null)) : base;
          b.disabled = !val;
          b.setAttribute('aria-pressed', String(PIC_LOOK[k] ? cur === k : (cur === 'fluent' && fontLook === k)));
          if (!val) { sample.textContent = ''; return; }
          if (E3L && E3L.decode(val)) E3L.paint(sample, val);
          else { if (sample.hasAttribute('data-mk-emoji')) sample.removeAttribute('data-mk-emoji'); if (sample.textContent !== val || sample.children.length) sample.textContent = val; }
        });
        // Roji and Baloni have no other look: no row of switched-off buttons
        look.hidden = !look.querySelector('[data-emoji-look]:not(:disabled)') || !look.querySelectorAll('[data-emoji-look]:not(:disabled)')[1];
      };
      look.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-emoji-look]'); if (!b || b.disabled) return;
        ev.stopPropagation();
        var k = b.dataset.emojiLook, v = _selectedEmoji, base = v ? plainOf(v) : null;
        var font = PIC_LOOK[k] ? '' : k;
        LOOKS.forEach(function (o) { if (o[2]) c.classList.toggle(o[2], o[0] === font); });
        window.mkSetEmojiLook(name, font);
        if (PIC_LOOK[k]) { if (_lookHook) _lookHook(k, base ? styled(base, k) : v); }
        else if (_lookHook) _lookHook('fluent', base || v);
        paintLook(_selectedEmoji);
      });
    }
    var refit = function () { if (typeof window.mkFitEmojiInside === 'function') requestAnimationFrame(function () { window.mkFitEmojiInside(c); }); };
    /* The size slider beside the card: the editor's M3 edge slider (filled below the bar
       handle, a stop dot at the top), 60–350 %; the card follows while dragging, the size
       is saved on release; S / M / L / XL below are its presets. */
    var MIN = 60, MAX = 350, cur = 100;
    // no slider (nor S / M / L / XL) where the size does nothing visible: the original card
    var sizeBox = container.querySelector('.mkp-size'); if (sizeBox) sizeBox.hidden = !part;
    var sl = document.createElement('div'); sl.className = 'mkp-ez'; sl.setAttribute('role', 'slider'); sl.tabIndex = 0; sl.hidden = !part;
    sl.setAttribute('aria-label', 'Emoji izmērs kartītē'); sl.setAttribute('aria-valuemin', MIN); sl.setAttribute('aria-valuemax', MAX);
    sl.innerHTML = '<i class="mkp-ez-off"></i><i class="mkp-ez-on"></i><i class="mkp-ez-dot"></i><b class="mkp-ez-knob"></b><span class="mkp-ez-tip"></span>';
    stage.appendChild(sl);
    var paintSlider = function (v) {
      var f = (v - MIN) / (MAX - MIN);
      sl.style.setProperty('--f', f.toFixed(4)); sl.setAttribute('aria-valuenow', v);
      sl.querySelector('.mkp-ez-tip').textContent = v + '%';
    };
    var apply = function (v) {
      cur = v;
      if (v === 100) { c.classList.remove('mk-emoji-zs'); c.style.removeProperty('--mk-ez'); }
      else { c.classList.add('mk-emoji-zs'); c.style.setProperty('--mk-ez', (v / 100).toFixed(2)); }
      paintSlider(v); refit();
      container.querySelectorAll('[data-emoji-size]').forEach(function (x) { x.setAttribute('aria-pressed', String(+x.dataset.emojiSize === v)); });
    };
    var save = function () { if (typeof window.mkSetEmojiSize === 'function') window.mkSetEmojiSize(name, cur); };
    var fromY = function (ev) { var b = sl.getBoundingClientRect(); var f = 1 - (ev.clientY - b.top - 8) / Math.max(1, b.height - 16); return Math.round(MIN + Math.max(0, Math.min(1, f)) * (MAX - MIN)); };
    var sliding = null;
    sl.addEventListener('pointerdown', function (ev) { if (ev.button !== 0) return; ev.preventDefault(); ev.stopPropagation(); sliding = ev.pointerId; try { sl.setPointerCapture(ev.pointerId); } catch (_e) {} sl.classList.add('is-on'); apply(fromY(ev)); });
    sl.addEventListener('pointermove', function (ev) { if (sliding !== ev.pointerId) return; apply(fromY(ev)); });
    var end = function (ev) { if (sliding !== ev.pointerId) return; sliding = null; sl.classList.remove('is-on'); save(); };
    sl.addEventListener('pointerup', end); sl.addEventListener('pointercancel', end);
    sl.addEventListener('keydown', function (ev) {
      var d = ev.key === 'ArrowUp' || ev.key === 'ArrowRight' ? 5 : ev.key === 'ArrowDown' || ev.key === 'ArrowLeft' ? -5 : 0;
      if (!d) return; ev.preventDefault(); apply(Math.max(MIN, Math.min(MAX, cur + d * (ev.shiftKey ? 4 : 1)))); save();
    });
    return (_live = {
      emoji: function (e) { var v = e ? safeEmoji(e) : null; updateCardEmoji(c, name, v); paintLook(v); refit(); },
      size: function (v) { apply(Math.round(Math.max(MIN, Math.min(MAX, Number(v) || 100)))); }
    });
  }
  function previewModalEmoji(e) {
    if (_live) _live.emoji(e || _selectedEmoji);
    var pe = document.getElementById('mkp-modal-prev-emoji');
    if (pe) paintEmoji(pe, e || '', true);
    var bg = document.getElementById('mkp-modal-bg-emoji');
    if (bg) paintEmoji(bg, e || '', true);
    var big = document.getElementById('mkp-modal-picked-big');
    if (big) paintEmoji(big, e || '—', true);
    var name = document.getElementById('mkp-modal-picked-name');
    if (name) name.textContent = e ? getEmojiName(e) : 'Nav izvēlēts';
    var cat = document.getElementById('mkp-modal-picked-cat');
    if (cat) cat.textContent = e ? (SECTION_TITLES[getEmojiSection(e)] || '') : '';
  }

  // Save button: label → spinner → check (MinkaMotion.pending); an error
  // state gets no check. Resolves with the save state.
  function savingMotion(btn, work) {
    var MM = window.MinkaMotion;
    if (!btn || !MM || !MM.pending) return work;
    var flagged = Promise.resolve(work).then(function (st) { return st === 'error' ? false : st; });
    return MM.pending(btn, flagged).then(function (st) { return st === false ? 'error' : st; });
  }

  /* Emoji tab: choosing saves (a quick run of clicks is saved once, 350 ms after the last);
     leaving the tab or closing the window saves what is still waiting, at once. */
  var _autoTimer = 0, _autoWorker = null;
  function commitSelection(workerName, btn) {
    clearTimeout(_autoTimer); _autoTimer = 0; _autoWorker = null;
    if (!workerName) return null;
    var want = safeEmoji(_selectedEmoji) || null, have = safeEmoji(_data[workerName]) || null;
    if (want === have) return null;
    if (want) _data[workerName] = want; else delete _data[workerName];
    refreshAllCards();
    // a background that follows the emoji follows it now, before the editor may read the look
    if (typeof window.mkSyncEmojiBackground === 'function') window.mkSyncEmojiBackground(workerName);
    var dot = document.getElementById('mkp-modal-dot'), syncText = document.getElementById('mkp-modal-sync-text');
    if (dot) dot.className = 'mkp-sync-dot mkp-syncing';
    var work = saveToGist(workerName);
    var run = btn && btn.isConnected ? savingMotion(btn, work) : work;
    return Promise.resolve(run).then(function (state) {
      if (dot) dot.className = 'mkp-sync-dot ' + (state === 'github' ? 'mkp-ok' : state === 'local' ? 'mkp-local' : state === 'github-read' ? 'mkp-github-read' : 'mkp-err');
      if (syncText) syncText.textContent = state === 'error' ? 'Kļūda' : 'Saglabāts';
      if (state === 'error' && btn && btn.isConnected) btn.textContent = 'Kļūda';
      return state;
    });
  }
  function scheduleCommit(workerName) {
    clearTimeout(_autoTimer); _autoWorker = workerName;
    _autoTimer = setTimeout(function () { commitSelection(workerName, document.getElementById('mkp-modal-save')); }, 350);
  }
  function flushSelection() { if (_autoTimer && _autoWorker) commitSelection(_autoWorker, null); }

  /* An emoji on a card opens the person's own window on the Emoji tab: one place to
     choose it, with the real card as the preview (the old separate picker is gone). */
  function openPicker(workerName, anchorEl) {
    if (!workerName || typeof window.showWorkerSchedule !== 'function') return;
    var shift = anchorEl && anchorEl.getAttribute && (anchorEl.getAttribute('data-shift') || '') || '';
    window.showWorkerSchedule(workerName, shift, { view: 'emoji', origin: anchorEl || null });
  }

  // ── CSS ───────────────────────────────────────────────────────────────────────
  function injectCSS() {
    if (document.getElementById('mk-emoji-css')) return;
    var s = document.createElement('style');
    s.id = 'mk-emoji-css';
    s.textContent = `
      /* ── Card badge ── */
      .mk-emoji-badge {
        position:relative;
        display:flex;
        align-items:center;
        justify-content:center;
        flex:0 0 22px;
        width:22px;
        height:22px;
        font-size:17px;
        line-height:1;
        pointer-events:auto;
        cursor:pointer;
        user-select:none;
        z-index:6;
        border-radius:999px;
        transform-origin:center center;
        transition:
          transform .28s cubic-bezier(.22,.9,.2,1),
          filter .28s ease,
          opacity .2s ease,
          font-size .18s ease,
          width .18s ease,
          height .18s ease;
        filter:none;
        text-rendering:optimizeLegibility;
        -webkit-font-smoothing:antialiased;
      }
      .mk-emoji-badge::before {
        content:'';
        position:absolute;
        inset:-4px;
        border-radius:inherit;
        background:
          radial-gradient(circle at 35% 35%, rgba(255,255,255,.24), rgba(255,255,255,0) 42%),
          radial-gradient(circle at 50% 55%, rgba(167,139,250,.22), rgba(167,139,250,0) 70%);
        opacity:0;
        transform:scale(.82);
        transition:opacity .24s ease, transform .28s ease;
        z-index:-1;
      }
      .mk-emoji-badge.mk-emoji-hovered {
        font-size:22px;
        filter:drop-shadow(0 6px 14px rgba(0,0,0,.18));
        animation:mkEmojiFlow 1.7s cubic-bezier(.45,.05,.55,.95) infinite;
      }
      html[data-performance="low"] .mk-emoji-badge.mk-emoji-hovered {
        filter:none;
        animation:none;
      }
      html[data-performance="medium"] .mk-emoji-badge.mk-emoji-hovered {
        animation:mkEmojiFlow 2.4s cubic-bezier(.45,.05,.55,.95) infinite;
      }
      .mk-emoji-badge.mk-emoji-hovered::before {
        opacity:1;
        transform:scale(1.08);
      }
      .shift-icons {
        display:flex !important;
        align-items:center !important;
        justify-content:flex-end !important;
        gap:5px !important;
        position:relative !important;
        overflow:visible !important;
        padding-right:0 !important;
        min-height:22px;
        flex:0 0 auto;
      }
      .card {
        position:relative;
        overflow:visible !important;
      }
      .card-top {
        overflow:visible !important;
        align-items:flex-start !important;
      }
      @keyframes mkEmojiFlow {
        0%, 100% {
          transform: translate3d(0,0,0) rotate(0deg);
        }
        18% {
          transform: translate3d(0,-1px,0) rotate(-4deg);
        }
        38% {
          transform: translate3d(1px,-3px,0) rotate(3deg);
        }
        58% {
          transform: translate3d(0,-2px,0) rotate(-2deg);
        }
        78% {
          transform: translate3d(-1px,-1px,0) rotate(2deg);
        }
      }

      /* ── Side panel ── */
      .mk-emoji-side {
        position:absolute; top:6px; right:8px;
        font-size:18px; line-height:1;
        pointer-events:none; user-select:none; z-index:2;
      }

      /* ── Edit button ── */
      .mk-emoji-edit-btn {
        position:absolute; bottom:22px; right:4px;
        width:20px; height:20px; border:none;
        background:transparent; border-radius:6px;
        font-size:12px; cursor:pointer; opacity:0;
        transition:opacity .15s,background .15s;
        padding:0; line-height:1; display:flex;
        align-items:center; justify-content:center; z-index:10;
      }
      .card:hover .mk-emoji-edit-btn { opacity:1; background:rgba(139,92,246,0.35); }
      html[data-performance="low"] .card:hover .mk-emoji-edit-btn { background:rgba(139,92,246,0.18); }
      .card { position:relative; }

      /* ── Picker shell ── */

      .mkp-inner {
        background:rgba(10,7,24,0.99);
        border:1px solid rgba(139,92,246,0.45);
        border-radius:18px;
        box-shadow:0 28px 70px rgba(0,0,0,0.9);
        overflow:hidden; display:flex; flex-direction:column;
        max-height:90vh;
      }
      .mkp-title {
        font-size:9px; letter-spacing:2.5px;
        color:rgba(167,139,250,0.6); font-weight:800;
        text-align:center; padding:10px 36px 8px;
        border-bottom:1px solid rgba(255,255,255,0.05);
        flex-shrink:0; position:relative;
      }
      .mkp-close {
        position:absolute; right:10px; top:50%; transform:translateY(-50%);
        background:none; border:none; color:rgba(255,255,255,0.3);
        font-size:13px; cursor:pointer; padding:2px 6px; border-radius:4px;
      }
      .mkp-close:hover { color:#fff; background:rgba(255,255,255,0.08); }

      /* Body */
      .mkp-body {
        display:flex; flex-direction:row;
        flex:1; min-height:0; overflow:hidden;
      }
      .mkp-left {
        flex:1; display:flex; flex-direction:column;
        min-width:0; border-right:1px solid rgba(255,255,255,0.05);
        overflow:hidden;
      }

      /* Tabs */
      .mkp-tabs {
        display:flex; gap:2px; padding:7px 7px 5px;
        flex-shrink:0; flex-wrap:nowrap; overflow-x:auto;
        scrollbar-width:none;
      }
      .mkp-tabs::-webkit-scrollbar { display:none; }
      .mkp-tab {
        border:none; background:transparent; border-radius:8px;
        font-size:20px; cursor:pointer; padding:4px 8px;
        transition:background .12s, transform .12s;
        line-height:1; flex-shrink:0;
      }
      .mkp-tab:hover { background:rgba(255,255,255,0.08); transform:scale(1.2); }
      html[data-performance="low"] .mkp-tab:hover { transform:none; }
      html[data-performance="medium"] .mkp-tab:hover { transform:scale(1.08); }
      .mkp-tab-active { background:rgba(139,92,246,0.3) !important; box-shadow:0 0 0 1px rgba(139,92,246,0.5); }

      /* Grid */
      .mkp-grid {
        display:grid;
        grid-template-columns:repeat(9,1fr);
        gap:1px; padding:4px 7px 8px;
        overflow-y:auto; flex:1;
        scrollbar-width:thin;
        scrollbar-color:rgba(139,92,246,0.3) transparent;
      }
      .mkp-emoji-btn {
        border:none; background:transparent; border-radius:8px;
        font-size:22px; cursor:pointer; aspect-ratio:1;
        display:flex; align-items:center; justify-content:center;
        padding:0; position:relative;
        transition:transform .1s, background .1s;
      }
      .mkp-emoji-btn:hover:not(.mkp-locked) {
        transform:scale(1.35);
        background:rgba(139,92,246,0.22); z-index:5;
      }
      html[data-performance="low"] .mkp-emoji-btn:hover:not(.mkp-locked) {
        transform:none;
        background:rgba(139,92,246,0.14);
      }
      html[data-performance="medium"] .mkp-emoji-btn:hover:not(.mkp-locked) {
        transform:scale(1.14);
      }
      .mkp-emoji-btn.mkp-selected {
        background:rgba(139,92,246,0.4);
        box-shadow:0 0 0 1.5px rgba(167,139,250,0.7);
      }

      /* Locked */
      .mkp-locked { cursor:not-allowed; opacity:0.45; position:relative; }
      .mkp-lock-emoji { filter:grayscale(1); font-size:18px; }
      .mkp-lock-badge {
        position:absolute; bottom:1px; right:1px;
        font-size:6px; font-weight:900; color:#fbbf24;
        background:rgba(0,0,0,0.75); border-radius:3px;
        padding:1px 2px; line-height:1; pointer-events:none;
      }
      .mkp-locked.mkp-lock-flash { animation:mkLockShake .3s ease; }
      @keyframes mkLockShake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-3px)} 75%{transform:translateX(3px)} }

      /* Live preview */
      .mkp-preview-wrap {
        width:120px; flex-shrink:0;
        display:flex; flex-direction:column;
        align-items:center; padding:12px 8px; gap:8px;
      }
      .mkp-preview-label {
        font-size:7px; font-weight:900; letter-spacing:1.5px;
        text-transform:uppercase; color:rgba(167,139,250,0.5);
        text-align:center; line-height:1.4;
      }
      .mkp-preview-card {
        background:rgba(255,255,255,0.04);
        border:1px solid rgba(139,92,246,0.3);
        border-radius:14px; padding:10px 8px 8px;
        width:100%; text-align:center;
        box-shadow:0 4px 20px rgba(0,0,0,0.5);
      }
      .mkp-prev-top {
        display:flex; justify-content:space-between;
        align-items:center; margin-bottom:6px;
      }
      .mkp-prev-init {
        font-size:9px; font-weight:800;
        background:rgba(139,92,246,0.2);
        border:1px solid rgba(139,92,246,0.3);
        border-radius:6px; padding:2px 5px; color:#b78bff;
      }
      .mkp-prev-emoji { font-size:20px; line-height:1; min-width:24px; text-align:right; }
      .mkp-prev-shift { font-size:28px; font-weight:900; color:#a78bfa; letter-spacing:-1px; line-height:1; margin:2px 0; }
      .mkp-prev-name { font-size:11px; font-weight:800; color:#fff; }
      .mkp-prev-sub { font-size:9px; color:rgba(255,255,255,0.4); margin-top:1px; }

      /* Footer */
      .mkp-footer {
        display:flex; align-items:center; gap:6px;
        padding:8px 10px; flex-shrink:0;
        border-top:1px solid rgba(255,255,255,0.05);
      }
      .mkp-btn {
        flex:1; padding:7px 0; border-radius:10px;
        border:none; font-size:10px; font-weight:800;
        cursor:pointer; font-family:inherit;
      }
      .mkp-clear { background:rgba(255,255,255,0.07); color:rgba(255,255,255,0.4); }
      .mkp-clear:hover { background:rgba(255,255,255,0.12); }
      .mkp-save { background:linear-gradient(135deg,#6d28d9,#9333ea); color:#fff; box-shadow:0 3px 12px rgba(109,40,217,0.4); }
      .mkp-save:hover { opacity:.88; }
      .mkp-sync-meta { display:flex;align-items:center;gap:7px;min-width:118px;justify-content:center; }
      .mkp-sync-text { font-size:9px;color:rgba(255,255,255,0.45);font-weight:700;letter-spacing:.05em;white-space:nowrap; }
      .mkp-sync-dot { width:6px;height:6px;border-radius:50%;flex-shrink:0;background:rgba(255,255,255,0.12); }
      .mkp-sync-dot.mkp-local  { background:#f59e0b;box-shadow:0 0 5px #f59e0b; }
      .mkp-sync-dot.mkp-github-read { background:#a78bfa;box-shadow:0 0 5px #a78bfa; }
      .mkp-sync-dot.mkp-syncing{ background:#60a5fa;box-shadow:0 0 5px #60a5fa;animation:mkPulse .6s infinite alternate; }
      .mkp-sync-dot.mkp-ok     { background:#34d399;box-shadow:0 0 5px #34d399; }
      .mkp-sync-dot.mkp-err    { background:#f87171;box-shadow:0 0 5px #f87171; }
      @keyframes mkPulse{from{opacity:.4}to{opacity:1}}

      /* Modal inline preview panel */
      .mkp-modal-preview {
        width: 110px;
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 8px 6px 0 6px;
        gap: 6px;
        border-left: 1px solid rgba(255,255,255,0.05);
      }
      .mkp-modal-preview .mkp-preview-label {
        font-size: 6.5px;
        font-weight: 900;
        letter-spacing: 1.5px;
        text-transform: uppercase;
        color: rgba(167,139,250,0.45);
        text-align: center;
        line-height: 1.4;
      }
      .mkp-prev-emoji {
        transition: transform .2s cubic-bezier(.34,1.56,.64,1) !important;
      }

      /* Context menu */
      #mk-ctx-menu {
        background: #14141d;
        border: 1px solid #23232f;
        border-radius: 12px;
        padding: 5px;
        min-width: 155px;
        box-shadow: 0 16px 42px rgba(0,0,0,0.72);
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
        animation: none;
      }
      @keyframes mkCtxIn { from{opacity:0;transform:scale(.94)} to{opacity:1;transform:scale(1)} }
      html[data-performance="low"] .mk-ctx-menu { animation:none; }
      .mk-ctx-item {
        padding: 8px 12px;
        font-size: 12px;
        font-weight: 600;
        color: #dde4ff;
        cursor: pointer;
        border-radius: 8px;
        transition: background .1s;
        font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      }
      .mk-ctx-item:hover { background: rgba(255,255,255,0.07); }
      .mk-ctx-remove { color: rgba(248,113,113,0.8) !important; }
      .mk-ctx-remove:hover { background: rgba(248,113,113,0.12) !important; }
      .mk-ctx-sep { height:1px; background:rgba(255,255,255,0.07); margin:4px 0; }
      .mk-ctx-label {
        padding: 5px 12px 4px;
        font-size: 9px; font-weight: 700;
        color: rgba(255,255,255,0.45);
        letter-spacing: .08em; text-transform: uppercase;
      }

      /* Lightweight picker redesign from EmojiPicker.html */
      .mk-emoji-badge,
      .mk-emoji-badge.mk-emoji-hovered {
        animation:none !important;
        filter:none !important;
        transform:none !important;
        transition:opacity .12s ease !important;
        font-size:18px !important;
      }
      .mk-emoji-badge::before { display:none !important; }
      .mk-emoji-edit-btn {
        background:transparent !important;
        box-shadow:none !important;
        filter:none !important;
      }
      .card:hover .mk-emoji-edit-btn { background:rgba(255,255,255,.08) !important; }
      .mkp-inner {
        background:#14141d !important;
        border:1px solid #23232f !important;
        border-radius:22px !important;
        box-shadow:0 26px 70px rgba(0,0,0,.78), inset 0 0 0 1px rgba(255,255,255,.05) !important;
        max-height:min(82vh, 720px) !important;
        display:grid !important;
        grid-template-rows:auto auto minmax(0, 1fr) auto !important;
        overflow:hidden !important;
        backdrop-filter:none !important;
        -webkit-backdrop-filter:none !important;
      }
      .mkp-title {
        display:grid !important;
        grid-template-columns:1fr auto 1fr !important;
        align-items:center !important;
        padding:18px 22px !important;
        border-bottom:1px solid #1f1f2a !important;
        color:#b0b0c0 !important;
        font:800 12px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
        letter-spacing:.22em !important;
        text-transform:uppercase !important;
        text-align:center !important;
      }
      .mkp-title > span { grid-column:2 !important; }
      .mkp-close {
        grid-column:3 !important;
        justify-self:end !important;
        position:static !important;
        transform:none !important;
        width:32px !important;
        height:32px !important;
        border-radius:50% !important;
        display:grid !important;
        place-items:center !important;
        background:#1a1a25 !important;
        border:1px solid #23232f !important;
        color:#b0b0c0 !important;
        font:800 17px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
        padding:0 !important;
      }
      .mkp-close:hover { background:#20202c !important; color:#fff !important; }
      .mkp-toolbar {
        display:grid !important;
        grid-template-columns:minmax(190px,280px) 1fr !important;
        gap:14px !important;
        padding:14px 20px !important;
        border-bottom:1px solid #1f1f2a !important;
        background:#14141d !important;
      }
      .mkp-search {
        display:flex !important;
        align-items:center !important;
        gap:8px !important;
        min-width:0 !important;
        background:#1a1a25 !important;
        border:1px solid #23232f !important;
        border-radius:10px !important;
        padding:9px 12px !important;
        color:#7a7a8c !important;
      }
      .mkp-search input {
        width:100% !important;
        min-width:0 !important;
        border:0 !important;
        outline:0 !important;
        background:transparent !important;
        color:#fff !important;
        font:500 14px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
      }
      .mkp-search input::placeholder { color:#7a7a8c !important; }
      .mkp-tabs {
        display:grid !important;
        grid-template-columns:repeat(8, minmax(0, 1fr)) !important;
        gap:6px !important;
        padding:0 !important;
        overflow:visible !important;
      }
      .mkp-tab {
        position:relative !important;
        height:40px !important;
        border-radius:10px !important;
        border:1px solid transparent !important;
        background:transparent !important;
        color:#fff !important;
        display:grid !important;
        place-items:center !important;
        font-size:20px !important;
        padding:0 !important;
        transition:background .1s, border-color .1s !important;
        transform:none !important;
        box-shadow:none !important;
      }
      .mkp-tab:hover { background:rgba(255,255,255,.04) !important; transform:none !important; }
      .mkp-tab-active {
        background:rgba(255,255,255,.06) !important;
        border-color:rgba(255,255,255,.18) !important;
        box-shadow:none !important;
      }
      .mkp-cat-name {
        position:absolute !important;
        top:44px !important;
        left:50% !important;
        transform:translateX(-50%) !important;
        padding:3px 7px !important;
        border-radius:6px !important;
        background:#1a1a25 !important;
        border:1px solid #23232f !important;
        color:#7a7a8c !important;
        font:800 10px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
        letter-spacing:.06em !important;
        text-transform:uppercase !important;
        white-space:nowrap !important;
        opacity:0 !important;
        pointer-events:none !important;
        z-index:5 !important;
      }
      .mkp-tab:hover .mkp-cat-name { opacity:1 !important; }
      /* "Jaunums" on the 3D sets: a small pill on the tab, the picture under it (the
         worker window has its own, the same look) */

      .mkp-body {
        display:grid !important;
        grid-template-columns:minmax(0, 1fr) 280px !important;
        min-height:0 !important;
        overflow:hidden !important;
        background:#14141d !important;
      }
      .mkp-left {
        min-width:0 !important;
        border-right:1px solid #1f1f2a !important;
        overflow:auto !important;
        padding:16px 20px !important;
        contain:layout style paint !important;
      }
      .mkp-group {
        margin:0 0 26px !important;
        content-visibility:auto; contain-intrinsic-size:auto 260px;
      }
      .mkp-grid-page.mkp-in { animation:mkp-page-in .16s ease-out both; }
      @keyframes mkp-page-in { from { opacity:0; transform:translateY(3px); } to { opacity:1; transform:none; } }
      .mkp-group:last-child {
        margin-bottom:0 !important;
      }
      .mkp-group h5 {
        margin:0 0 18px !important;
        color:#7a7a8c !important;
        font:900 12px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
        letter-spacing:.22em !important;
        text-transform:uppercase !important;
      }
      .mkp-grid {
        display:grid !important;
        grid-template-columns:repeat(9, minmax(0, 1fr)) !important;
        gap:18px 26px !important;
        padding:0 !important;
        overflow:visible !important;
        scrollbar-width:thin !important;
        scrollbar-color:#343442 transparent !important;
        contain:layout style !important;
      }
      .mkp-empty {
        grid-column:1 / -1 !important;
        color:#7a7a8c !important;
        font:700 13px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
        padding:28px 8px !important;
        text-align:center !important;
      }
      .mkp-emoji-btn {
        border:1px solid transparent !important;
        background:transparent !important;
        border-radius:10px !important;
        font-size:26px !important;
        aspect-ratio:1 / 1 !important;
        display:grid !important;
        place-items:center !important;
        cursor:pointer !important;
        padding:0 !important;
        transform:none !important;
        filter:none !important;
        box-shadow:none !important;
        transition:background .1s, border-color .1s !important;
        contain:layout style !important;
      }
      .mkp-emoji-btn:hover:not(.mkp-locked) {
        transform:none !important;
        filter:none !important;
        background:rgba(255,255,255,.05) !important;
        border-color:rgba(255,255,255,.10) !important;
        z-index:auto !important;
      }
      .mkp-emoji-btn.mkp-selected {
        background:rgba(255,255,255,.12) !important;
        border-color:rgba(255,255,255,.62) !important;
        box-shadow:inset 0 0 0 1px rgba(255,255,255,.24) !important;
      }
      .mkp-locked { opacity:.45 !important; cursor:not-allowed !important; }
      .mkp-lock-emoji { filter:grayscale(1) !important; }
      .mkp-preview-wrap {
        width:auto !important;
        padding:18px !important;
        display:flex !important;
        flex-direction:column !important;
        gap:14px !important;
        align-items:stretch !important;
        border-left:0 !important;
      }
      .mkp-preview-label {
        display:block !important;
        color:#7a7a8c !important;
        font:800 11px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
        letter-spacing:.18em !important;
        text-transform:uppercase !important;
        text-align:center !important;
      }
      .mkp-preview-card {
        position:relative !important;
        overflow:hidden !important;
        width:100% !important;
        height:220px !important;
        display:grid !important;
        grid-template-rows:auto 1fr auto !important;
        padding:14px !important;
        border-radius:18px !important;
        background:#14141d !important;
        border:1px solid #20202c !important;
        box-shadow:inset 0 0 0 1px rgba(255,107,122,.22) !important;
        text-align:initial !important;
      }
      .mkp-prev-top {
        display:flex !important;
        align-items:flex-start !important;
        justify-content:space-between !important;
        margin:0 !important;
        position:relative !important;
        z-index:2 !important;
      }
      .mkp-prev-init {
        display:block !important;
        padding:0 !important;
        border:0 !important;
        background:transparent !important;
        color:rgba(255,107,122,.32) !important;
        font:900 28px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
        letter-spacing:.02em !important;
      }
      .mkp-prev-side-emoji {
        margin-top:4px !important;
        font-size:20px !important;
        line-height:1 !important;
      }
      .mkp-prev-month {
        text-align:right !important;
        line-height:1.15 !important;
      }
      .mkp-prev-month span {
        display:block !important;
        color:#fff !important;
        font:900 14px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
        font-variant-numeric:tabular-nums !important;
      }
      .mkp-prev-month em {
        display:block !important;
        margin-top:2px !important;
        color:#7a7a8c !important;
        font:800 8px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
        letter-spacing:.14em !important;
        text-transform:uppercase !important;
        font-style:normal !important;
      }
      .mkp-prev-center {
        position:relative !important;
        align-self:center !important;
        text-align:center !important;
      }
      .mkp-prev-bg-emoji {
        position:absolute !important;
        top:50% !important;
        left:50% !important;
        transform:translate(-50%, -58%) !important;
        font-size:110px !important;
        line-height:1 !important;
        opacity:.14 !important;
        pointer-events:none !important;
        user-select:none !important;
      }
      .mkp-prev-shift {
        position:relative !important;
        z-index:1 !important;
        margin:0 !important;
        color:#ff6b7a !important;
        font:900 42px/.95 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
        letter-spacing:-.03em !important;
        font-variant-numeric:tabular-nums !important;
      }
      .mkp-prev-name {
        position:relative !important;
        z-index:1 !important;
        margin-top:6px !important;
        color:#fff !important;
        font:900 16px/1.08 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
      }
      .mkp-prev-sub {
        position:relative !important;
        z-index:1 !important;
        margin-top:2px !important;
        color:#fff !important;
        font:700 12px/1.1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
      }
      .mkp-prev-segs {
        display:grid !important;
        grid-template-columns:repeat(10, 1fr) !important;
        gap:3px !important;
        position:relative !important;
        z-index:2 !important;
      }
      .mkp-prev-segs span {
        height:6px !important;
        border-radius:2px !important;
        background:#23232f !important;
      }
      .mkp-prev-segs span.on { background:rgba(251,191,36,.40) !important; }
      .mkp-prev-segs span.on-s { background:#fbbf24 !important; }
      .mkp-picked-meta {
        display:grid !important;
        grid-template-columns:auto 1fr !important;
        align-items:center !important;
        gap:12px !important;
        padding:10px 12px !important;
        border-radius:12px !important;
        background:#1a1a25 !important;
        border:1px solid #23232f !important;
      }
      .mkp-picked-big {
        font-size:32px !important;
        line-height:1 !important;
      }
      .mkp-picked-meta div div {
        color:#fff !important;
        font:800 13px/1.15 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
      }
      .mkp-picked-meta span {
        display:block !important;
        margin-top:3px !important;
        color:#7a7a8c !important;
        font:800 11px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
        letter-spacing:.08em !important;
        text-transform:uppercase !important;
      }
      .mkp-footer {
        display:grid !important;
        grid-template-columns:auto 1fr auto !important;
        align-items:center !important;
        gap:12px !important;
        padding:14px 18px !important;
        border-top:1px solid #1f1f2a !important;
        background:#14141d !important;
      }
      .mkp-btn {
        flex:initial !important;
        height:40px !important;
        padding:0 18px !important;
        border-radius:10px !important;
        border:1px solid #23232f !important;
        background:#1a1a25 !important;
        color:#b0b0c0 !important;
        font:800 14px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
        box-shadow:none !important;
      }
      .mkp-btn:hover { background:#20202c !important; color:#fff !important; }
      .mkp-save {
        background:#34d399 !important;
        color:#04241a !important;
        border-color:transparent !important;
        padding:0 22px !important;
      }
      .mkp-sync-meta {
        display:none !important;
        min-width:0 !important;
      }
      .mkp-sync-dot {
        box-shadow:none !important;
        animation:none !important;
      }
      .mkp-sync-text {
        color:#7a7a8c !important;
        font:700 12px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif !important;
        letter-spacing:0 !important;
        text-transform:none !important;
      }
      .mkp-modal-body {
        grid-template-columns:minmax(0, 1fr) 240px !important;
      }
      #modal-emoji-view .mkp-toolbar {
        padding:0 0 14px !important;
        border-bottom:0 !important;
      }
      #modal-emoji-view .mkp-grid {
        max-height:none !important;
        overflow:visible !important;
        padding:0 !important;
      }
      #modal-emoji-view .mkp-left {
        padding:0 14px 0 0 !important;
        border-right:0 !important;
        max-height:min(44vh, 430px) !important;
        overflow-y:auto !important;
        overflow-x:hidden !important;
        scrollbar-width:none !important;
      }
      #modal-emoji-view .mkp-left::-webkit-scrollbar {
        width:0 !important;
        height:0 !important;
      }
      #modal-emoji-view .mkp-preview-wrap {
        padding:0 0 0 14px !important;
      }
      #modal-emoji-view .mkp-footer {
        padding:14px 0 0 !important;
        border-top:1px solid #1f1f2a !important;
      }
      
      #modal-emoji-view .mkp-toolbar {
        grid-template-columns:1fr !important;
      }
      
      #modal-emoji-view .mkp-tabs {
        grid-template-columns:repeat(8, minmax(34px, 1fr)) !important;
      }
      
      #modal-emoji-view .mkp-modal-body {
        grid-template-columns:1fr !important;
      }
      
      #modal-emoji-view .mkp-preview-wrap {
        display:none !important;
      }
      
      #modal-emoji-view .mkp-grid {
        grid-template-columns:repeat(8, minmax(0, 1fr)) !important;
      }
      @media (max-width: 720px) {
        .mkp-body { grid-template-columns:1fr !important; }
        .mkp-preview-wrap { display:none !important; }
        .mkp-toolbar { grid-template-columns:1fr !important; }
        .mkp-tabs { grid-template-columns:repeat(8, minmax(34px, 1fr)) !important; }
        .mkp-grid { grid-template-columns:repeat(7, minmax(0, 1fr)) !important; }
      }
    `;
    document.head.appendChild(s);
  }

  // ── INIT ──────────────────────────────────────────────────────────────────────
  function init() {
    injectCSS();
    loadLocal();
    hookNewCards();
    refreshAllCards();
    // In a microtask, not 120 ms later: the new day's cards get their 3D
    // emoji before the browser paints them, so the plain glyph never shows
    // and swaps a moment later. Same work, done once per rebuild.
    var hookQueued = false;
    var queueCardHook = function() {
      if (hookQueued) return;
      hookQueued = true;
      Promise.resolve().then(function() { hookQueued = false; hookNewCards(); });
    };
    ['grafiks-list', 'radiographers-duty', 'radiologists-duty'].forEach(function(id) {
      var container = document.getElementById(id);
      if (!container) return;
      // The card list is written by RG Engine, which says when; the side columns are rebuilt at
      // their top level. A body-wide subtree observer also reacted to every timer tick.
      if (id === 'grafiks-list') container.addEventListener('rg:patched', queueCardHook);
      else new MutationObserver(queueCardHook).observe(container, { childList: true });
    });
    setTimeout(loadFromGist, 250);
    if (window.MinkaApi || GIST_ID) setInterval(loadFromGist, POLL_MS);
    document.addEventListener('visibilitychange', function() {
      if (!document.hidden) { refreshAllCards(); loadFromGist(); }
    });
    document.addEventListener('rg:change', function(e) {
      if (e.detail !== 'emoji' && e.detail !== 'resume') return;
      if (emojiReadPending) emojiReadAgain = true;
      else loadFromGist();
    });
    document.addEventListener('minka:auth-ok', loadFromGist);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    setTimeout(init, 400);
  }

  // Track current worker in modal
  var _modalWorker = null;

  var _origShowWorker = null;
  function patchShowWorker() {
    if (window.showWorkerSchedule && window.showWorkerSchedule !== _patchedShowWorker) {
      _origShowWorker = window.showWorkerSchedule;
      window.showWorkerSchedule = _patchedShowWorker;
    }
  }
  function _patchedShowWorker(workerName) {
    _modalWorker = workerName;
    // every argument through (the third one picks the fatigue curve's range)
    if (_origShowWorker) _origShowWorker.apply(this, arguments);
  }
  patchShowWorker(); /* patch immediately on load */
  if (window.visibleEvery) window.visibleEvery(patchShowWorker, 30000);
  else setInterval(function(){ if(!document.hidden) patchShowWorker(); }, 30000);

  function renderInModal(container) {
    if (!container || !_modalWorker) return;
    var workerName = _modalWorker;
    var workerLvl = window.MinkaDaybook ? 10 : getWorkerLvl(workerName);
    var current = safeEmoji(_data[workerName]) || null;
    if (_activeWorker !== workerName) {
      _activeWorker = workerName;
      _selectedEmoji = current;
    }
    var _sel = safeEmoji(_selectedEmoji);
    // Open where the person's emoji is: its look and its category.
    if (_sel) {
      var st0 = styleOf(_sel);
      if (st0 === 'noto' || st0 === 'notoanim') _style = st0; else if (st0 === 'fluent') _style = 'fluent';
      _activeTab = getEmojiSection(_sel);
    }
    if (!categories().some(function (c) { return c.id === _activeTab; })) _activeTab = 'all';
    var workerFirst = workerName.split(' ')[0] || '';
    var workerSur   = workerName.split(' ').slice(1).join(' ') || '';
    var initials    = ((workerFirst[0]||'') + (workerSur[0]||'')).toUpperCase();

    var footer =
      '<div class="mkp-footer" style="padding:8px 0 0;">' +
        '<button class="mkp-btn mkp-clear" data-mk-modal-clear="1">Noņemt</button>' +
        '<div class="mkp-size" role="group" aria-label="Emoji izmērs kartītē"><span>Izmērs kartītē</span>' +
          [['80', 'S'], ['100', 'M'], ['220', 'L'], ['340', 'XL']].map(function (z) {
            var cur = typeof window.mkGetEmojiSize === 'function' ? window.mkGetEmojiSize(workerName) : 100;
            return '<button type="button" data-emoji-size="' + z[0] + '" aria-pressed="' + (String(cur) === z[0]) + '">' + z[1] + '</button>';
          }).join('') + '</div>' +
        '<button class="mkp-btn mkp-asbg" id="mkp-modal-asbg" title="Šo emoji likt kā kartītes fonu">Likt kā fonu</button>' +
        '<button class="mkp-btn mkp-save" id="mkp-modal-save">Saglabāt</button>' +
      '</div>';

    var emojiCat = getEmojiSection(_sel || '');
    var preview =
      '<div class="mkp-preview-wrap mkp-modal-preview">' +
        '<div class="mkp-preview-label">Dzīvais priekšskatījums</div>' +
        '<div class="mkp-preview-card">' +
          '<div class="mkp-prev-top">' +
            '<div><div class="mkp-prev-init">' + escapeHtml(initials) + '</div><div class="mkp-prev-side-emoji" id="mkp-modal-prev-emoji">' + escapeHtml(_sel||'') + '</div></div>' +
            '<div class="mkp-prev-month"><span>132h</span><em>Mēnesī</em></div>' +
          '</div>' +
          '<div class="mkp-prev-center">' +
            '<span class="mkp-prev-bg-emoji" id="mkp-modal-bg-emoji">' + escapeHtml(_sel||'') + '</span>' +
            '<div class="mkp-prev-shift">24</div>' +
            '<div class="mkp-prev-name">' + escapeHtml(workerFirst) + '</div>' +
            '<div class="mkp-prev-sub">' + escapeHtml(workerSur) + '</div>' +
          '</div>' +
          '<div class="mkp-prev-segs"><span class="on"></span><span class="on"></span><span class="on-s"></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>' +
        '</div>' +
        '<div class="mkp-picked-meta"><div class="mkp-picked-big" id="mkp-modal-picked-big">' + escapeHtml(_sel || '—') + '</div><div><div id="mkp-modal-picked-name">' + escapeHtml(_sel ? getEmojiName(_sel) : 'Nav izvēlēts') + '</div><span id="mkp-modal-picked-cat">' + escapeHtml(_sel ? (SECTION_TITLES[emojiCat] || '') : '') + '</span></div></div>' +
      '</div>';

    container.innerHTML =
      '<div class="mkp-toolbar">' +
        '<label class="mkp-search"><span>⌕</span><input id="mkp-modal-search-input" value="' + String(_emojiQuery || '').replace(/"/g, '&quot;') + '" placeholder="Meklēt emoji..." autocomplete="off"></label>' +
        '<div class="mkp-cats" role="group" aria-label="Kategorija">' + buildCategoryChips() + '</div>' +
      '</div>' +
      '<div class="mkp-body mkp-modal-body">' +
        '<div class="mkp-left"></div>' +
        preview +
      '</div>' +
      footer;

    var left = container.querySelector('.mkp-left');
    showGridPage(left, workerLvl);
    warmPickerFont();
    bindGrid(left, previewModalEmoji, function (e) { _sel = e; _selectedEmoji = e; markSelected(left, e); previewModalEmoji(e); tintWindow(e); scheduleCommit(workerName); });
    if (_sel && window.MinkaEmoji3D && window.MinkaEmoji3D.decode(_sel)) previewModalEmoji(_sel);
    tintWindow(_sel);
    // the live preview of the person's own card
    if (liveCard(container, workerName)) {
      _live.emoji(_sel);
      _live.size(typeof window.mkGetEmojiSize === 'function' ? window.mkGetEmojiSize(workerName) : 100);
    }
    // Category row: chips that wrap, nothing is cut.
    var catRow = container.querySelector('.mkp-cats');
    function bindChips() {
      if (!catRow) return;
      catRow.innerHTML = buildCategoryChips();
      catRow.querySelectorAll('.mkp-chip').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          _activeTab = btn.getAttribute('data-tab');
          catRow.querySelectorAll('.mkp-chip').forEach(function (b) { var on = b === btn; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
          showGridPage(left, workerLvl);
        });
      });
    }
    bindChips();
    // A look chosen under the preview (liveCard): the emoji in that look, and the grid too.
    _lookHook = function (style, value) {
      _style = style;
      bindChips();
      if (value && value !== _sel) { _sel = value; _selectedEmoji = value; previewModalEmoji(value); tintWindow(value); scheduleCommit(workerName); }
      showGridPage(left, workerLvl);
      markSelected(left, _sel);
    };

    var searchInput = container.querySelector('#mkp-modal-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function(e) {
        _emojiQuery = e.target.value || '';
        clearTimeout(_emojiSearchTimer);
        _emojiSearchTimer = setTimeout(function(){ showGridPage(left, workerLvl); }, 90);
      });
      if (_emojiQuery) {
        searchInput.focus();
        searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
      }
    }

    // Clear
    var clearBtn = container.querySelector('[data-mk-modal-clear]');
    if (clearBtn) clearBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      _sel = null;
      _selectedEmoji = null;
      container.querySelectorAll('.mkp-emoji-btn').forEach(function(b) { b.classList.remove('mkp-selected'); });
      tintWindow(null);
      scheduleCommit(workerName);
      var pe = document.getElementById('mkp-modal-prev-emoji');
      var bg = document.getElementById('mkp-modal-bg-emoji');
      var big = document.getElementById('mkp-modal-picked-big');
      var name = document.getElementById('mkp-modal-picked-name');
      var cat = document.getElementById('mkp-modal-picked-cat');
      if (pe) pe.textContent = '';
      if (bg) bg.textContent = '';
      if (big) big.textContent = '—';
      if (name) name.textContent = 'Nav izvēlēts';
      if (cat) cat.textContent = '';
    });

    // Save
    var saveBtn = document.getElementById('mkp-modal-save');
    var dot = document.getElementById('mkp-modal-dot');
    var syncText = document.getElementById('mkp-modal-sync-text');
    if (saveBtn) saveBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      _sel = _selectedEmoji;
      commitSelection(workerName, saveBtn);
    });
    // Izmērs kartītē: the emoji's size on this person's card, saved at once.
    container.querySelectorAll('[data-emoji-size]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        container.querySelectorAll('[data-emoji-size]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        if (_live) _live.size(+b.dataset.emojiSize);
        if (typeof window.mkSetEmojiSize === 'function') window.mkSetEmojiSize(workerName, b.dataset.emojiSize);
      });
    });
    // "Likt kā fonu": keep the chosen emoji, make it the card's background and show it in Izskats → Fons.
    var asBg = document.getElementById('mkp-modal-asbg');
    if (asBg) asBg.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!_selectedEmoji) return;
      if (_data[workerName] !== _selectedEmoji) { _data[workerName] = _selectedEmoji; refreshAllCards(); saveToGist(workerName); }
      if (typeof window.mkSetEmojiBackground === 'function' && window.mkSetEmojiBackground(workerName) && typeof window.showModalView === 'function') {
        window.showModalView('skin');
        setTimeout(function () { var t = document.querySelector('[data-org-tab="background"]'); if (t) t.click(); }, 60);
      }
    });
  }

  window.MinkaEmoji = {
    flush: flushSelection,
    get: getEmojiForWorker,
    safe: safeEmoji,
    refresh: refreshAllCards,
    reload: loadFromGist,
    renderInModal: renderInModal,
    // Everyone's emoji (a copy), for js/page/card-pictures-warm.js.
    all: function () { return Object.assign({}, _data); },
    // The Fluent catalogue, so other pickers in the app offer the same set
    // instead of a handful of hardcoded faces. Copies, not the live arrays.
    catalogue: function () {
      var bySection = {};
      Object.keys(EMOJI_BY_SECTION).forEach(function (key) { bySection[key] = EMOJI_BY_SECTION[key].slice(); });
      return {
        sections: SECTIONS.map(function (sec) { return { id: sec.id, label: sec.label, title: sec.title }; }),
        bySection: bySection,
        names: Object.assign({}, EMOJI_NAMES)
      };
    }
  };
})();
