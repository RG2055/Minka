import { loadClubRating } from '../integration/persistence.js';
import { esc,fmtNum } from './activities.js?v=20261214e2';
import { realmFor, blends, LAST_LEVEL, getRoyalLevelSpec } from './royal-levels.js?v=20261214e2';

const pages = [
  'Šorīt saule neuzlēca. No Kafijas pasaules atceļojusi pupiņa, no Saldumu burbuļiem — burbulis. Pufs grib pagatavot sauli.',
  'Pirmā lampiņa! No grants izpeldēja zelta karpa. Tai pie astes piesiets mazs zvaniņš.',
  'Zelta karpa piezvana katru reizi, kad lente aiznes konfekti portālā. Kas tur klausās?',
  'Pufs saskaita sešpadsmit tukšas spuldzītes. Aiz katras stiklā iegravēts saules stars.',
  'Stiklā parādās zīmīte no vakardienas. “Neizslēdziet katlu. Es vēl esmu otrā pusē.”',
  'Velniņš atpazīst rokrakstu. Tā ir viņa māsa Dzirkstele. Vakar viņa aizgāja pēc rīta gaismas.',
  'No portāla izripo zila poga. Tieši tādas bija uz Dzirksteles priekšauta.',
  'Katlā kāds klauvē. Trīs īsi sitieni, tad pauze. Pufs atbild ar karotīti.',
  'Bosa krūzītē atspīd otra darbnīca. Aiz stikla Dzirkstele griež vārstu pretējā virzienā.',
  'Boss pakrata galvu. Viņš visu nakti turējis portālu vaļā, lai Dzirkstele varētu atgriezties.',
  'Pufs uzliek uz lentes spogulīti. Tagad viņi var sarunāties ar gaismas zīmēm.',
  'Dzirkstele parāda sauju dzirkstu. Viņa bija mēģinājusi salabot sauli viena pati.',
  'Pēdējās četras lampiņas iezīmē ceļu mājup. Tikai lente kustas nepareizajā virzienā!',
  'Velniņš noņem kroni un iesprauž to starp zobratiem. Lente apstājas uz vienu elpas vilcienu.',
  'No otras puses atskan smiekli. Cauri portālam izspraucas karotes gals.',
  'Pufs un Boss reizē satver karoti. Vēl viena gaismiņa, un varēs vilkt!',
  'Dzirkstele ir mājās! Viņa atver plaukstas. Pa jumta logu pirmoreiz saule uzlec no darbnīcas iekšpuses.'
];
const chapters=['Zvaniņš dzelmē','Vēstule no vakardienas','Aiz katla stikla','Ceļš mājup'];
const portrait=new URL('../../../assets/butnes/pufs-happy.webp?v=1',import.meta.url).href;

// Five discoveries per hour. The king turns the dial once every five trays.
const hours=[
  ['Pazudusī stunda',
    'Saule gan spīd darbnīcā, bet aiz loga vēl ir nakts. Dzirkstele atver Saules pulksteni. Trūkst visu divpadsmit stundu!',
    'Zem ciparnīcas ir trīs krāsu recepte. Pufs saliek konfektes pēc kārtas. Kaut kas nošķaudās.',
    'No cukurtrauka izsprāgst jāņtārpiņi. Katram uz muguras ir mazītiņš cipars.',
    'Burve uzzīmē ciparus uz loga. Tie savienojas taciņā no katla līdz jumtam.',
    'Pirmā stunda ir iesprūdusi skurstenī. Padod gaismu no rindas uz rindu!'],
  ['Lietus uz augšu',
    'Pirmā stunda tikšķ. Otrā aizpeld griestos kopā ar lietus lāsi. Tagad viss krīt uz augšu.',
    'Rudais skatās griestos. Tur peld viņa zelta karpa. Kas tad palicis akvārijā?',
    'Akvārijā šūpojas mākonis. Pufs piesien tam diegu un izlaiž pa logu.',
    'Mākonis līst no abām pusēm. Arī karpa beidzot nolaižas savā vannā.',
    'Pēdējā pilienā spīd divnieks. Rudais izvelk to ar ķepu. Tas smaržo pēc medus.'],
  ['Bišu pasts',
    'Divi sitieni pamodina pastnieci Biti. Viņai ir sūtījums jau kopš vakardienas.',
    'Adrese uz aploksnes paslēpta zem divām medus kārtām. Apakšējā vēl silta.',
    '“Tam, kurš nekad neguļ.” Visi paskatās uz karali. Karalis skaļi krāc.',
    'Dzirkstele pieliek vēstuli pie pulksteņa. No tā izslīd sena pastkastīte.',
    'Kastītē guļ trešā stunda un maza stikla prizma. Cauri tai var redzēt rītdienu.'],
  ['Septiņi atspulgi',
    'Prizmā redzamas septiņas darbnīcas. Tikai vienā konveijers met ēnu.',
    'Burve palaiž gaismas staru. Seši atspulgi samirkšķina acis. Septītais pamāj pretī.',
    'Tas ir velniņš no rītdienas. Viņš rāda četrus pirkstus un drebinās.',
    'Aiz stikla plaisā ledus. Divi stari reizē uzzīmē durvis.',
    'Ceturtā stunda ir atkausēta. Pa durvju spraugu darbnīcā iepūš sniegu.'],
  ['Sniega vēstule',
    'Uz grīdas paliek ķepu nospiedumi. Tie ved līdz saldētavai, kurā neviens nav bijis gadiem.',
    'Aiz ledus sienas dzirdama šūpuļdziesma. To prot tikai karaļa vecmāmiņa.',
    'Sasalušā mūzikas kastītē iestrēdzis piecinieks. Ledus kūst tikai tur, kur trāpa konfektes.',
    'Dziesma atsākas. Pufs zina otro balsi, taču kāds dzied sekundi par agru.',
    'Piecinieks iekrīt vietā. Kastīte izmet divas notis, vienu sārtu, otru zilu.'],
  ['Duets',
    'Divas notis var nospēlēt tikai reizē. Burve iedod velniņam karoti un Pufam vāku.',
    'Pirmais mēģinājums pamodina visu ielu. Otrais pamodina klavieres.',
    'Pa taustiņiem lēkā maza sestā stunda. Tā baidās no solo.',
    'Karalis sāk sist ritmu ar krūzīti. Pufs pievienojas ar vāku.',
    'Duets beidzas tieši sešos. Darbnīcu pāršķeļ divas upes, un katra tek uz savu pusi.'],
  ['Divas straumes',
    'Vienā upē peld vakardiena, otrā rītdiena. Kur palikusi šodiena?',
    'Rudais iemērc ķepu abās. Vienā viņš vēl ir kaķēns, otrā jau sirms runcis.',
    'Burve noliek pāri straumēm otu. Tās vidū uzplaukst šodienas pirmā puķe.',
    'Zem zieda atrodas maza slūžu svira. Velniņš to pagriež.',
    'Septītā stunda iznirst no upes gultnes. No izžuvušā dibena ceļas karsti burbuļi.'],
  ['Kvēlojošā krāsns',
    'Darbnīcas krāsnī pamodusies lava. Zem tās karaļa vecā panna kļuvusi sarkana.',
    '“Tur cepās astoņnieki!” Karalis atceras savu pirmo darba dienu.',
    'Dzirkstele pagriež krānu. Zem atdzisušās garozas vēl kvēlo otra kārta.',
    'Pufs ar lāpstiņu paceļ divus zeltainus gredzenus. Tie salīp kopā.',
    'Astotā stunda smaržo pēc kanēļa. Karalis ar pēdējo ogli iededz pirmo ielas lukturi.'],
  ['Lukturu iela',
    'Lukturi grib iedegties pēc kārtas. Pirmais rāda ceļu uz veco staciju.',
    'Biļešu lodziņā kāds aizmirsis deviņas mazas biļetes. Uz visām viens galamērķis.',
    '“Pēdējā pietura — Pusnakts.” Vilciens pienāk bez skaņas.',
    'Rudais pamana, ka mašīnists ir viņa paša ēna. Tā pasniedz kabatas pulksteni.',
    'Pulkstenī tikšķ devītā stunda. Ēna lūdz palīdzēt atrast karaļa pazudušo kroni.'],
  ['Saules kronis',
    'Kronis sadalījies sīkās dzirkstelēs. Tās iemirdzas, kad satiekas īpašās konfektes.',
    'Zem katra akmens iegravēts kāda darbnīcas meistara vārds.',
    'Pašā vidū ir tukša vieta. Karalis iespiež tur Pufa mazo plaukstu.',
    'Kronim trūkst viena stara. Velniņš atceras, ko toreiz iesprauda starp zobratiem.',
    'Ritens beidzot apstājas. Izcel kroni, kamēr tas vēl nav aizripojis!'],
  ['Paisuma atslēga',
    'Desmitā stunda vietā. Ar katru gājienu mainās paisums. Atslēga te parādās, te pazūd.',
    'Zelta karpa rāda, kur apstāsies vilnis. Rudais pirmoreiz pacietīgi gaida.',
    'Vilnis atkāpjas. Kaķis izvelk atslēgu un atdod karpai viņas zvaniņu.',
    'Atslēga der portālam. Otrā pusē stāv tukša darbnīca ar galdu divpadsmit viesiem.',
    'Vienpadsmitā stunda ir zem šķīvja. Uz divpadsmitā kāds atstājis tikai melnu apli.'],
  ['Pēdējā nakts',
    'Tas ir aptumsums. Dzirkstele saprot, ka sauli nevar atnest mājās pa vienai krāsai.',
    'Katrs noliek uz lentes savu krāsu. Pufs pēdējo pataupa naktij.',
    '“Ja vienmēr būs diena, kad mēs gulēsim?” Karalis beidzot noliek krūzīti.',
    'Burve uzglezno debesīm otru pusi. Tajā ir vieta gan mēnesim, gan zvaigznēm.',
    'Lente atnes divpadsmito stundu. Pēdējo reizi piepildi katlu, lai iegrieztu abus rādītājus.']
];
export function dawn(m) {
  const won=Math.max(0,Math.min(LAST_LEVEL,m.level-1+Number(!!m.completed)));
  if(won>=1200){
    const realm=realmFor(Math.min(LAST_LEVEL,won+1));
    const text=won===LAST_LEVEL?'Pufs ieliek pērli pulkstenī. Pirmo reizi rītausma vienlaikus pienāk visās sešās salās.':[
      'Pulkstenis atmodina sešas salas. Džungļos starp lapām pazib gaisma. Minka seko jāņtārpiņiem.',
      'Gaismiņas atduras pret ledus durvīm. Aiz tām Minka saklausa kādu saucam pēc palīdzības.',
      'Ledus kūst. Zem tā guļ pūķis, kas silda upi ar elpu. Pufs meklē drošu pāreju.',
      'Kongs pārceļ Pufu pāri upei. Pretī viņš lūdz atgūt pilsētas pazudušo melodiju.',
      'Kad atskan pēdējā nots, zem tilta atveras gliemežvāks. Tā pērle iekrīt jūrā.',
      'Zivtiņas aizpeld pa spožajām pēdām. Atgūsti pērli un nogādā to darbnīcā.'
    ][realm.id];
    return {won,chapter:11,title:realm.title,label:(won-1200)+'/180',text};
  }
  const chapter=Math.min(hours.length-1,Math.floor(won/100));
  const [name,...lines]=hours[chapter];
  const title=won<16?chapters[Math.floor(won/4)]:name;
  const label=won<16?`${won}/16`:`${chapter+1}. stunda (${won===LAST_LEVEL?20:Math.floor(won%100/5)}/20)`;
  const text=won<=16?pages[won]:won===999?'Kronis ir vesels! Tā vidū velniņš ierauga desmito stundu. Vēl jāpagriež krāns.':
    won===LAST_LEVEL?'Pulkstenis sit divpadsmit. Aiz loga aust rīts. Kad nākamā maiņa ienāk pa durvīm, Pufs jau guļ uz siltā vāka.':
    lines[Math.floor(won%100/20)];
  return {won,chapter,title,label,text};
}

function heading(title) {
  return `<div class="mx-cp-mhead"><h3>${title}</h3><button type="button" class="mx-cp-x" data-mclose aria-label="Aizvērt">×</button></div>`;
}

const icon=new URL('../../../assets/club/icons/',import.meta.url).href;
const ingredients={
  bomb:icon+'rainbow_bomb.webp',
  bean:new URL('../../../assets/candy/coffee/tile-bean.webp',import.meta.url).href,
  bubble:new URL('../../../assets/bubble/b-blue.webp',import.meta.url).href
};
const valleys=Array.from({length:5},(_,i)=>new URL('../../../assets/candy/ui/map-w'+i+'.webp',import.meta.url).href);
const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
export function openDiary(session, open, close, refresh, selected,offset) {
  const m=session.mission, {won}=dawn(m);
  const lv=Math.min(LAST_LEVEL,Math.max(session.club.resume?.bossWave||0,won+1,m.level+Number(!!session.club.stars[m.level])));
  const current=Math.min(LAST_LEVEL,selected??lv);
  const {title,label,text}=dawn({level:Math.min(current,lv),completed:!!session.club.stars[current] && current<=lv});
  const finished=current===LAST_LEVEL && !!session.club.stars[LAST_LEVEL];
  const start=Math.floor((current-1)/8)*8+1, spec=current===m.level?m.spec:getRoyalLevelSpec(current);
  const nums=Array.from({length:Math.min(8,LAST_LEVEL-start+1)},(_,i)=>start+i);
  const x=[200,268,255,169,132,188,257,200],y=i=>716-i*88;
  let path=`M${x[0]} ${y(0)}`;
  for(let i=1;i<nums.length;i++)path+=` C${x[i-1]} ${y(i)+40} ${x[i]} ${y(i)+40} ${x[i]} ${y(i)}`;
  const nodes=nums.map((l,i)=>{
    const rating=session.club.stars[l];
    return `<button type="button" class="mx-step ${x[i]<200?'near-left':''} ${l<lv||rating?'done':l===lv?'here':'locked'} ${l%5&&l!==LAST_LEVEL?'':'hard'}" data-step="${l}" aria-pressed="${current===l}" style="left:${x[i]/4}%;top:${y(i)}px">
      ${l===lv?`<img src="${portrait}" alt="">`:''}${l}
      <small>${rating?stars(rating):l<lv?'✓':l===lv?'TU':l===LAST_LEVEL?'FINĀLS':l%5===0?'BOSS':''}</small></button>`;
  }).join('');
  const q=spec.quest;
  const best=loadClubRating('stage',current).slice(0,3);
  const collected=session.club.stars[current]||0;
  const holes=new Set(spec.plan.holes), frost=new Map(q?.ice);
  const preview=Array.from({length:49},(_,k)=>`<i class="${holes.has(k)?'gap':frost.has(k)?'frost':spec.plan.specials.some(o=>o.key===k)?'special':''}"></i>`).join('');
  const upper=start+8>LAST_LEVEL?'':`<button type="button" class="mx-island-hop" data-step="${start+8}">↑  ${start+8}–${Math.min(LAST_LEVEL,start+15)}</button>`;
  const lower=start===1?'':`<button type="button" class="mx-island-hop prev" data-step="${start-1}">↓  ${start-8}–${start-1}</button>`;
  const island=realmFor(current);
  const vista=island?new URL('../../../assets/club/textures/realm'+island.id+'.webp',import.meta.url).href:valleys[((start-1)/8)%5];
  open(`<div class="mx-island" style="background-image:url(${vista})">
    <div class="mx-terrain">${upper}<svg viewBox="0 0 400 820" preserveAspectRatio="none" aria-hidden="true">
      <path d="${path}" fill="none" stroke="#fff9dc" stroke-width="23" />
      <path d="${path}" fill="none" stroke="#ff619e" stroke-width="15" stroke-dasharray="11 8" />
    </svg>${nodes}${lower}</div></div>
    <div class="mx-brief">
      ${heading(current+'. līmenis')}
      <section>
      <div class="mx-mould"><div class="mx-pattern">${preview}</div>
        <div><strong>${spec.plan.name}</strong><div>${spec.moves} ${spec.moves%10===1 && spec.moves%100!==11?'gājiens':'gājieni'}</div><div class="mx-star-line">${stars(collected)}</div></div>
      </div>
      ${q?`<p class="mx-task"><b>${q.order==='cargo'?`Kastes ×${q.ice.length} un burbuļi ×${q.ice.length}`:`${q.name} ×${q.goal}`}</b><br>${q.hint}</p>`:`<div class="mx-jobs">Zivis ×${spec.fishGoal} un katls ×${spec.bossGoal}</div>`}
      <div class="mx-tale"><b>${finished?'Darbnīcas meistars!':title} <small>${label}</small></b><p>${text}</p></div>
      <details class="mx-cookbook"><summary>Pufa receptes (${blends.filter((_,i)=>session.club.recipes&(1<<i)).length}/3)</summary>
      <p>Samaini abas sastāvdaļas vietām. Par katru jaunu recepti saņem 50 konfektes.</p>
      ${blends.map(({pair,name},i)=>`<div>${pair.map(id=>`<img src="${ingredients[id]}" alt="${({bean:'Kafijas pupiņa',bubble:'Burbulis',bomb:'Varavīksnes bumba'})[id]}">`).join(' + ')}<b>${name}</b> ${session.club.recipes&(1<<i)?'✓':'○'}</div>`).join('')}</details>
      <div class="mx-localtop"><b>Līmeņa rekordi šajā ierīcē</b>${best.map((r,i)=>`<div>${i+1}. ${esc(r.name)} <b>${fmtNum(r.points)}</b></div>`).join('')||'<div>Vēl nav rezultātu</div>'}</div>
      <p>⚡ Savāc 15 konfektes, un portāls notīrīs rindu.</p><div class="mx-trick"><span>${`<img src="${icon}yellow_lemon.webp" alt="">`.repeat(4)}</span> → <img src="${icon}golden_fish.webp" alt=""> Saliec kvadrātu!</div>
      ${won>=4 ? `<div class="mx-choose">${['Medus gaisma','Mēness gaisma'].map((v,i)=>`<button type="button" aria-pressed="${session.palette===i}" data-palette="${i}">${v}</button>`).join('')}</div>`:''}
      </section>
      <button type="button" class="mx-play" ${current<=lv?'data-play':'data-step="'+lv+'"'}>${current<=lv?(current===m.level&&!m.completed?'Turpināt':current<lv||finished?'Spēlēt vēlreiz':'Spēlēt'):'Atpakaļ uz '+lv+'. līmeni'}</button>
    </div>`,el=>{
    el.classList.add('is-trail');
    const island=el.querySelector('.mx-island');
    island.scrollTop=offset??(y(current-start)-island.clientHeight/2);
    el.querySelectorAll('[data-step]').forEach(btn=>btn.onclick=()=>{
      const n=+btn.dataset.step;
      openDiary(session,open,close,refresh,n,nums.includes(n)&&!btn.classList.contains('mx-play')?island.scrollTop:undefined);
    });
    el.querySelectorAll('[data-palette]').forEach(btn=>btn.onclick=()=>{
      session.savePalette(+btn.dataset.palette);
      openDiary(session,open,close,refresh,current,island.scrollTop);
    });
    const play=el.querySelector('[data-play]');
    if(play)play.onclick=()=>{close();session.startLevel(current);};
  });
}

export function setupTools(root,open,close) {
  const rail=root.querySelector('.mx-cp-rail'), bar=root.querySelector('.mx-cc-bottom-bar');
  const extra=['draw','shop','works','night','badges','feed-cat','fpscap','player'];
  const action=id=>root.querySelector(`[data-act="${id}"]`);
  for (const id of extra) if (id!=='player') action(id).style.display='none';
  bar.style.display='none';
  function tool(id,text,icon) {
    const btn=document.createElement('button');
    btn.type='button';
    btn.dataset.act=id;
    btn.className='mx-cp-tool';
    btn.innerHTML=`<svg viewBox="0 0 24 24" fill="#ffcc58" stroke="#733b1b" stroke-width="1.5">${icon}</svg><span>${text}</span>`;
    return btn;
  }
  rail.prepend(tool('story','LĪMEŅI','<path d="M3 4Q8 2 12 5Q17 2 21 4V20Q16 18 12 21Q8 18 3 20Z"/><path d="M12 5V21M6 9h4M14 9h4M6 13h4M14 13h4"/>'));
  rail.append(root.querySelector('[data-sfx-mute]'));
  rail.append(tool('more','VAIRĀK','<circle cx="4" cy="12" r="2.5"/><circle cx="12" cy="12" r="2.5"/><circle cx="20" cy="12" r="2.5"/>'));
  for(const [id,title] of [['story','Līmeņi'],['more','Darbnīcas izvēlne'],['arcade','Rādīt vai paslēpt laukumu']]){
    action(id).title=title;
    action(id).setAttribute('aria-label',title);
  }
  return {more(club,fps) {
    const labels=['Zīmēt','Veikals','Zīmējumi','Diena / nakts','Medaļas','Pabarot kaķi',`${fps} FPS`,'Spēlētājs'];
    const art=['🎨','gold_coin','🖼️','🌗','medal','orange_fish','⚙️','green_jelly'];
    const picture=a=>a.includes('_')||a==='medal'?`<img src="${icon}${a}.webp" alt="">`:a;
    open(heading('Darbnīca')+`<div class="mx-dawn"><div class="mx-skill"><span>Meistarība ${club.level}</span><span>${club.xp}/${club.level*120} XP</span><span><img src="${icon}gold_coin.webp" alt="Monētas"> ${club.coins}</span></div><div class="mx-extras">${extra.map((id,i)=>`<button type="button" data-go="${id}"><i aria-hidden="true">${picture(art[i])}</i>${labels[i]}</button>`).join('')}</div></div>`,el=>{
      el.classList.add('is-extras');
      el.querySelectorAll('[data-go]').forEach(btn=>btn.onclick=()=>{close();action(btn.dataset.go).click();});
    });
  }};
}
