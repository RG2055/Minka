// A relaxed introduction, three puzzles, then a royal challenge.
// The two counters in the room are optional except on older saved games.
// Only the highlighted order advances a new level.

// Cell indices in the 7 × 7 tray. A gap splits matches, but gravity crosses it.
export const LAST_LEVEL=1380;
const realms=[
  ['Saules džungļi','JELLIJS','jelly','#ffb737','#047e89','#075366','Portāls atver ziedu rindas vidū.',['honey','firefly','hive','stars'],[0,6,9,11,21,27,37,39,42,48]],
  ['Ledus pils','SALS','ice','#b5ffff','#348ce1','#17408a','Ledus stars aizsniedz arī sasalušos lauciņus.',['ice','ice2','frost','relay'],[1,5,14,20,16,18,30,32,28,34,43,47]],
  ['Lavas upe','PŪĶIS','dragon','#ffbc39','#f94416','#811c35','Lava izlauž ceļu arī rindā virs liesmām.',['lava','ember','jam','lava'],[3,9,15,21,27,33,39,45]],
  ['Konga spēks','KONGS','kong','#ffe588','#d77810','#73361b','Kongs satricina rindu un vidējo kolonnu.',['prism','magic','chain','prism2'],[0,1,5,6,17,31,42,43,47,48]],
  ['Nošu pilsēta','MAESTRO','espresso','#ffde75','#ed4285','#992253','Portāls skar katru otro taustiņu blakus rindā.',['recipe','twin','lantern','eclipse'],[1,3,5,8,12,36,40,43,45,47]],
  ['Pērļu līcis','PĒRĻU SARGS','jelly','#8cfff9','#009fd4','#084579','Vilnis sasniedz arī abas ārmalas.',['soda','fish','mint','soda'],[0,6,7,13,16,18,36,40,44,46]]
].map(([title,label,boss,rim,mid,deep,hint,orders,holes],id)=>({title,label,boss,rim,mid,deep,hint,orders,holes,id}));
export function realmFor(lv){
  if(lv<=5 || lv===999 || lv===1200)return null;
  return realms[lv>1200?Math.floor((lv-1201)/30)%6:Math.floor((lv-6)/5)%6];
}
const moulds = [
  ['Krustceles',3,21,27,45], ['Divi kanāli',9,16,30,37,11,18,32,39],
  ['Lodziņš',0,1,7,5,6,13,35,41,42,43,47,48], ['Slūžas',14,15,19,20,28,29,33,34],
  ['Skursteņi',2,9,4,11,37,39,44,46], ['Pērles',8,12,24,36,40],
  ['Zibens',0,7,8,16,32,40,41,48], ['Spole',3,10,14,20,28,34,38,45],
  ['Spārni',2,3,4,10,38,44,45,46], ['Virpulis',0,1,2,13,20,28,35,46,47,48],
  ['Salas',8,9,11,12,22,26,36,37,39,40], ['Smilšu pulkstenis',14,20,21,22,26,27,28,34],
  ['Upe',1,8,16,23,25,32,40,47], ['Vārti',3,10,17,31,38,45],
  ['Lāstekas',1,3,5,8,12,15,19], ['Rītausma',0,3,6,10,14,20,38,42,45,48],
  ['Sirds',0,3,6,28,34,35,36,40,41,42,43,44,46,47,48],
  ['Kronis',1,2,4,5,8,12,35,41,42,48], ['Lente',0,6,8,12,23,25,36,40,42,48],
  ['Bura',0,1,2,4,5,6,7,8,12,13,14,20,36,40],
  ['Piliens',0,1,5,6,7,13,35,41,42,43,47,48], ['Tauriņš',2,3,4,10,21,27,38,44,45,46],
  ['Balons',0,6,28,34,35,36,40,41,42,43,47,48], ['Pusnakts',1,5,15,19,24,29,33,43,47]
];
// The three worlds ship ingredients to the workshop in pairs.
export const blends=[
  {pair:['bubble','bean'],name:'Karameļu saule',hint:'Samaini burbuli ar pupiņu. Iegūsi sauli!'},
  {pair:['bubble','bomb'],name:'Zvaigžņu lietus',hint:'Samaini burbuli ar varavīksnes bumbu.'},
  {pair:['bean','bomb'],name:'Kafijas komēta',hint:'Samaini pupiņu ar varavīksnes bumbu.'}
];
export function workshopPlan(level) {
  if(level===999||level===1200||level===LAST_LEVEL)return {name:level===999?'Saules kronis':level===1200?'Saules pulkstenis':'Rīta pērle',holes:moulds[17].slice(1),seed:level,specials:[{key:22,s:'bomb'},{key:26,s:'bomb'}]};
  const round = Math.floor((level-1)/moulds.length);
  const realm=realmFor(level);
  const [name,...cells] = level>1200 && level%3===1?[realm.title,...realm.holes]:moulds[(level-1 + round*5) % moulds.length];
  const holes = cells.map(k => {
    let v=k;
    for(let i=0;i<round%4;i++)v=(v%7)*7+6-Math.floor(v/7);
    return round%8>=4? v+6-2*(v%7) : v;
  });
  const seed = (Math.imul(level, 2654435761) >>> 0);
  const keys = [24,16,32,18,30,10,38,22,26].filter(k => !holes.includes(k));
  const mix=level===1?0:level===3?1:level%5===0?(Math.floor(level/5)+1)%3:-1;
  if(mix>=0){
    const first=keys.find(k=>k%7<6&&!holes.includes(k+1));
    if(first!=null)return {name,holes,seed,mix,specials:blends[mix].pair.map((s,i)=>({key:first+i,s}))};
  }
  const first = seed%keys.length;
  const specials = [{key:keys[first],s:(level%5===1 || (level>16 && level%4===1)) ? 'bomb' : ['h','v','w','fish'][seed%4]}];
  if (holes.length>=8 || level%5===0) specials.push({key:keys[(first+1)%keys.length],s:level%2?'v':'h'});
  if(level>5 && level%4===2)specials[0].s=level%8===2?'bean':'bubble';
  return {name,holes,seed,specials};
}

export function getRoyalLevelSpec(levelNum = 1) {
  const lv = Math.min(LAST_LEVEL,Math.max(1, levelNum | 0));
  const cycle = Math.floor((lv - 1) / 5);
  const slot = (lv - 1) % 5;

  const profiles = [
    { tier: lv === 1 ? 'easy' : 'breather', label: lv === 1 ? 'IESĀKUMS' : 'ATELPA ✨', colors: 5, moves: 22, bossBase: 10, fishBase: 5,  rewardMult: 1.0 },
    { tier: 'normal',                       label: 'STANDARTS',                          colors: 6, moves: 20, bossBase: 13, fishBase: 7,  rewardMult: 1.2 },
    { tier: 'normal',                       label: 'IZAICINĀJUMS',                       colors: 6, moves: 19, bossBase: 16, fishBase: 8,  rewardMult: 1.4 },
    { tier: 'hard',                         label: 'GRŪTS 🔥',                           colors: 6, moves: 18, bossBase: 19, fishBase: 10, rewardMult: 2.0 },
    { tier: 'super',                        label: 'SUPER GRŪTS ⚡',                     colors: 6, moves: 19, bossBase: 24, fishBase: 12, rewardMult: 3.0 }
  ];
  const p = profiles[slot];
  const plan = workshopPlan(lv);
  const scale = Math.min(5, Math.floor(Math.sqrt(cycle * 2)));
  const tide = cycle ? (cycle + slot * 2) % 4 : 0;
  const bossGoal = p.bossBase + scale * 4 + (tide===1 ? 8 : 0);
  const fishGoal = p.fishBase + scale + (tide===2 ? 3 : 0);
  const quest = workshopQuest(lv,plan,fishGoal,bossGoal);
  // Higher regions revisit known orders with a new direction of gravity.
  if(lv>=101 && (lv%10===1||lv%10===8||lv%100===0)){
    quest.gravity=lv>=1001 && lv%10!==8?'tide':lv>=601 && lv%10!==8?'split':'up';
    quest.hint=({up:'↑',split:'↑↓',tide:'↕'})[quest.gravity]+' '+quest.hint;
  }
  const moves = p.moves + Math.floor(plan.holes.length/5) + (tide===2 ? 2 : 0);
  const rewardCoins = Math.round((80 + lv * 12) * p.rewardMult);
  const rewardXp = Math.round((70 + lv * 10) * p.rewardMult);

  return {
    level: lv, plan, quest,
    cycle: cycle + 1,
    slot: slot + 1,
    tier: p.tier,
    label: p.label,
    colors: quest.order==='magic'||quest.order.startsWith('prism')?5:quest.order==='mint'?6:p.colors,
    moves:lv===LAST_LEVEL||lv===1200||lv===999?26:moves+(quest.extra||0),
    baseBossGoal:bossGoal,
    bossGoal:quest.order==='king'?quest.goal:bossGoal,
    fishGoal,
    rewardCoins,
    rewardXp
  };
}

// Fixed teaching sequence, then complementary orders and moulds advance
// on different cycles. No order needs a click outside the board.
function workshopQuest(level,plan,fishGoal,bossGoal,allowCargo=true){
  if(allowCargo && (level===2 || level%10===7)){
    const lines=[
      [22,23,24,25,26,30,31,32,38],
      [15,16,17,18,19,23,25,30,32],
      [8,12,15,19,22,26,29,33,38],
      [10,16,18,22,24,26,30,32,38]
    ];
    const valid=k=>!plan.holes.includes(k)&&!plan.specials.some(v=>v.key===k);
    const locations=new Set([...lines[Math.floor(level/10)%4],...lines.flat()]);
    const ice=[...locations].filter(valid).slice(0,level===2?4:Math.min(9,5+Math.floor(level/100))).map(k=>[k,2]);
    return {order:'cargo',name:'Piegāde',hint:'Saliec 3 blakus kastei, pēc tam blakus burbulim.',goal:ice.length*2,ice,extra:3};
  }
  const tier=Math.min(3,Math.floor(level/15));
  const discovery=[
    [21,'recipe'],[41,'firefly'],[81,'relay'],[201,'hive'],[301,'prism'],
    [401,'frost'],[501,'twin'],[701,'ember'],[801,'lantern'],[901,'prism2'],[1101,'eclipse']
  ].filter(([start])=>level>=start);
  const recent=discovery.at(-1);
  // A teaching deal, a second try, then spaced returns in other moulds.
  const lesson=recent && [0,2,7,12].includes(level-recent[0])?recent[1]:
    discovery.length && [2,4,7,9].includes(level%10)?discovery[(Math.floor(level/10)*3+level%10)%discovery.length][1]:null;
  const seasonal=level>1200?realmFor(level).orders[(level%5-1+Math.floor((level-1201)/5))%4]:null;
  const order=level===999||level%5===0?'king':seasonal||lesson||[
    'all','ice','jam','fish','soda','honey','stars','chain',
    'mint','lava','ice2','magic','all','jam','honey','soda',
    'fish','chain','lava','stars','ice','magic','mint'
  ][(level-1-Math.floor(level/5))%23];
  const collection={
    all:['Konfektes','Samaini blakus konfektes, lai saliktu 3 vienādas.',18+tier*5],
    king:['Karalis','Piepildi karaļa katlu ar jebkurām konfektēm.',level===LAST_LEVEL||level===1200?120:level===999?99:bossGoal+10+Math.min(30,Math.floor(level/15)*2)],
    jam:['Zemenes','Savāc zemenes Pipara ievārījumam.',10+tier*2,0],
    fish:['Zivis','Saliec oranžās zivtiņas, lai pabarotu akvāriju.',fishGoal,4],
    stars:['Zvaigznes','Savāc zilās zvaigznes.',12+tier*2,1],
    mint:['Pufi','Savāc zaļos Pufus.',10+tier*2,5],
    chain:['Kaskādes','Izveido ķēdes reakcijas. Skaitās katra nākamā sakritība.',3+tier],
    magic:['Maģija','Saliec 4 vienādas konfektes rindā vai kvadrātā.',2+Math.min(1,tier)]
  };
  if(order==='recipe'||order==='twin'||order==='eclipse'){
    const colors=order==='recipe'?[0,2,3]:order==='twin'?[1,4,1,4]:[3,0,1,2,4];
    const batch=order==='recipe'?5:4;
    return {name:order==='recipe'?'Recepte':order==='twin'?'Duets':'Aptumsums',
      hint:'Savāc norādīto konfekti. Tad mainīsies krāsa.',order,colors,batch,
      color:colors[0],goal:colors.length*batch,extra:colors.length+1};
  }
  if(order==='prism'||order==='prism2'){
    return {name:'Prizma',hint:'Iedarbini svītras, bumbas vai īpašās zivis.',order,goal:order==='prism'?4:5,extra:3};
  }
  if(collection[order]){
    const [name,hint,goal,color]=collection[order];
    const extra=level<32?0:({all:29,chain:3,magic:1})[order]||0;
    return {name,hint,goal:goal+extra,color,order};
  }
  const [name,hint,layers]={
    firefly:['Jāņtārpiņi','Saliec 3 blakus gaismiņām, pirms tās aizlido.',1],
    relay:['Stafete','Iededz zelta rindu. Sāc no augšas.',1],
    lantern:['Lukturi','Iededz zelta kolonnu. Sāc no kreisās.',1],
    ember:['Ogles','Dzesē liesmas divreiz. Sāc no apakšas.',2],
    hive:['Šūnas','Savāc medu divās kārtās.',2],
    frost:['Sarma','Izkausē ledu ar sakritību tieši uz tā.',1],
    ice:['Ledus','Saliec 3 uz ledus vai tam blakus.',1],
    ice2:['Ledus','Salauz katru ledus kārtu divreiz.',2],
    honey:['Medus','Notīri medu, saliekot konfektes uz zelta lauciņiem.',1],
    lava:['Lava','Saliec 3 pie liesmām. Sāc ar apakšējo rindu.',1],
    soda:['Burbuļi','Saliec konfektes burbuļos, lai paceltu ūdeni.',1]
  }[order];
  const ice=[];
  const path=Array.from({length:49},(_,i)=>(i*19+level*3)%49)
    .filter(k=>!plan.holes.includes(k));
  if(order==='relay'||order==='lantern'){
    const vertical=order==='lantern';
    for(let i=0;i<7;i++){
      const group=path.filter(k=>(vertical?k%7:Math.floor(k/7))===i);
      ice.push([group[0],1]);
    }
    return {name,hint,order,ice,goal:ice.length,extra:4};
  }
  if(order==='firefly'){
    const ring=[8,9,10,11,12,19,26,33,40,39,38,37,36,29,22,15].filter(k=>path.includes(k));
    const n=Math.min(ring.length,level<60?4:7);
    for(let i=0;i<n;i++)ice.push([ring[Math.floor(i*ring.length/n)],1]);
    return {order,name,hint,ice,ring,goal:ice.length};
  }
  if(order==='lava'||order==='ember')path.sort((a,b)=>Math.floor(b/7)-Math.floor(a/7));
  const count=({lava:9,ember:7,hive:3,frost:6})[order]??(level>35&&order==='ice'?11:5);
  for(const k of path.slice(0,count+tier))ice.push([k,layers]);
  return {order,name,hint,ice,goal:layers*ice.length,extra:order==='hive'?6:order==='ember'?4:0};
}

export class MissionTracker {
  constructor(levelNum = 1, initial = {}) {
    this.level = Math.min(LAST_LEVEL,Math.max(1, levelNum | 0));
    this.spec = getRoyalLevelSpec(this.level);
    // Finish older trays using their original order.
    if(this.spec.quest.order==='cargo'&&initial.quest?.name&&initial.quest.name!=='Piegāde'){
      const s=this.spec;
      s.quest=workshopQuest(this.level,s.plan,s.fishGoal,s.bossGoal,false);
    }
    this.missionToken = 1;
    // Standalone consumers predating the workshop still play the dual order.
    if(initial.legacy!==false){
      if(this.spec.quest.order==='king')this.spec.bossGoal=this.spec.baseBossGoal;
      this.spec.quest=null;
    }
    this.charge=Math.max(0,Math.min(14,initial.chain?.charge|0));
    this.resetQuest(initial.quest);
    this.movesLeft = typeof initial.movesLeft === 'number' ? Math.max(0, initial.movesLeft | 0) : this.spec.moves;
    this.bossHits = Math.max(0, Math.min(this.spec.bossGoal, (initial.bossHits | 0) || 0));
    this.fishFed = Math.max(0, Math.min(this.spec.fishGoal, (initial.fishFed | 0) || 0));
    this.fishRewardClaimed = this.fishFed >= this.spec.fishGoal;
    this.bossDoneNotified = this.bossHits >= this.spec.bossGoal;
    this.completed = this.fulfilled;
    this.comboMeter = 0;
    this.comboX2Moves = 0;
    this.valvePressure = Math.max(0, Math.min(100, (initial.valvePressure | 0) || 0)); // 0..100% brass gauge
    this.valveBoostCharges = 0; // Active pressurized boost charges from turning the Brass Valve
    this.valveTurns = 0;
  }

  resetQuest(saved){
    const q=this.spec.quest;
    this.ice=new Map(q?.ice||[]);
    this.progress=0;
    if(q?.colors)q.color=q.colors[0];
    if(!q || saved?.name!==q.name)return;
    if(q.ring&&Array.isArray(saved.ice)){
      this.ice=new Map(saved.ice.filter(a=>q.ring.includes(a?.[0])).slice(0,q.goal));
      this.progress=q.goal-this.ice.size;
      return;
    }
    if(q.ice && Array.isArray(saved.ice)){
      const remaining=new Map(saved.ice.filter(a=>Array.isArray(a)&&a.length===2));
      for(const [k,hp] of this.ice){
        const left=Math.max(0,Math.min(hp,remaining.get(k)|0));
        this.progress+=hp-left;
        if(left)this.ice.set(k,left);else this.ice.delete(k);
      }
    }else this.progress=Math.min(q.goal,Math.max(0,saved.progress|0));
    if(q.colors)q.color=q.colors[Math.min(q.colors.length-1,Math.floor(this.progress/q.batch))];
  }
  get fulfilled(){
    const q=this.spec.quest;
    if(!q)return this.bossHits>=this.spec.bossGoal && this.fishFed>=this.spec.fishGoal;
    if(q.order==='fish')this.progress=this.fishFed;
    if(q.order==='king')this.progress=this.bossHits;
    return this.progress>=q.goal;
  }
  progressQuest(ev){
    const q=this.spec.quest;
    if(!q || this.progress>=q.goal)return;
    const drops=ev.candies||[];
    if(q.ice){
      const bottom=Math.floor(Math.max(...this.ice.keys())/7);
      const reach=['honey','soda','hive','frost'].includes(q.order)?0:1;
      const front=this.ice.keys().next().value;
      for(const [k,hp] of this.ice){
        if((q.order==='relay'||q.order==='lantern')&&k!==front)continue;
        if((q.order==='lava'||q.order==='ember') && Math.floor(k/7)!==bottom)continue;
        if(!drops.some(c=>Math.abs(c.r-Math.floor(k/7))+Math.abs(c.c-k%7)<=reach))continue;
        if(hp>1)this.ice.set(k,hp-1);else this.ice.delete(k);
        this.progress++;
      }
    }else if(q.colors){
      const step=Math.floor(this.progress/q.batch);
      this.progress=Math.min((step+1)*q.batch,this.progress+drops.filter(c=>c.type===q.color).length);
      q.color=q.colors[Math.min(q.colors.length-1,Math.floor(this.progress/q.batch))];
    }else if(q.order.startsWith('prism'))this.progress+=drops.filter(c=>c.special).length;
    else if(q.order==='all')this.progress+=ev.count||0;
    else if(q.color!=null)this.progress+=drops.filter(c=>c.type===q.color).length;
    else if(q.order==='chain')this.progress+=Number(ev.combo>=2);
    else this.progress+=ev.created||0;
    this.progress=Math.min(this.progress,q.goal);
  }

  // Called strictly ONCE per valid committed player swap (never per cascade step, never on invalid swap!)
  commitSwap() {
    if (this.completed) return { movesLeft: this.movesLeft, x2Mult: 1 };
    const x2Mult = this.comboX2Moves > 0 ? 2 : 1;
    if (this.comboX2Moves > 0) this.comboX2Moves--;
    this.movesLeft = Math.max(0, this.movesLeft - 1);
    return { movesLeft: this.movesLeft, x2Mult };
  }

  // Called immediately on every Match-3 clear (< 150 ms) — 100% FPS- and conveyor-independent!
  applyMatch(ev = {}, token = this.missionToken) {
    if (token !== this.missionToken || this.completed) {
      return {
        ignored: true, bossDelta: 0, fishDelta: 0, valveSurge: 0,
        fishJustCompleted: false, bossJustCompleted: false, levelJustCompleted: false,
        comboX2Triggered: false, fishRewardCoins: 0, fishRewardXp: 0,
        levelRewardCoins: 0, levelRewardXp: 0
      };
    }

    this.progressQuest(ev);
    const count = Math.max(0, ev.count | 0);
    const rawFish = Math.max(0, ev.fishCount | 0);
    const isBig = !!ev.isBig;

    // Combo x2 meter fills by match volume, consumed per player swap (not per cascade!)
    let comboX2Triggered = false;
    this.comboMeter = Math.min(100, this.comboMeter + (isBig ? 28 : 14));
    if (this.comboMeter >= 100 && this.comboX2Moves === 0) {
      this.comboMeter = 0;
      this.comboX2Moves = 3;
      comboX2Triggered = true;
    }

    // Immediate authoritative goal crediting:
    // - Fish candies feed the Big Aquarium immediately; overflow fish after aquarium is full help contain Coffee Boss!
    // - Non-fish candies directly contain Coffee Boss inside the Brass Boiler!
    const fishRoom = Math.max(0, this.spec.fishGoal - this.fishFed);
    const fishApplied = Math.min(fishRoom, rawFish);
    const overflowFish = Math.max(0, rawFish - fishApplied);
    this.fishFed += fishApplied;

    let valveSurge = 0;
    if (this.valveBoostCharges > 0 && count > 0) {
      this.valveBoostCharges--;
      valveSurge = 2; // Brass Valve pressurized boost adds +2 containment hits!
    }

    const rawBoss = (this.spec.quest?.order==='king'?count:Math.max(0,count-rawFish)+overflowFish)+valveSurge;
    const bossRoom = Math.max(0, this.spec.bossGoal - this.bossHits);
    const bossApplied = Math.min(bossRoom, rawBoss);
    this.bossHits += bossApplied;

    // Build boiler pressure gauge cleanly (reaches ventable 50%+ after ~2 matches!)
    this.valvePressure = Math.min(100, this.valvePressure + Math.min(35, count * 7 + (isBig ? 12 : 0)));

    let fishJustCompleted = false;
    let fishRewardCoins = 0;
    let fishRewardXp = 0;
    if (this.fishFed >= this.spec.fishGoal && !this.fishRewardClaimed) {
      this.fishRewardClaimed = true;
      fishJustCompleted = true;
      fishRewardCoins = 25;
      fishRewardXp = 30;
    }

    let bossJustCompleted = false;
    if (this.bossHits >= this.spec.bossGoal && !this.bossDoneNotified) {
      this.bossDoneNotified = true;
      bossJustCompleted = true;
    }

    // Resolve immediately, including when a final cascade uses the last move.
    let levelJustCompleted = false;
    let levelRewardCoins = 0;
    let levelRewardXp = 0;
    if (this.fulfilled && !this.completed) {
      this.completed = true;
      levelJustCompleted = true;
      levelRewardCoins = this.spec.rewardCoins;
      levelRewardXp = this.spec.rewardXp;
    }

    return {
      ignored: false,
      bossDelta: bossApplied,
      fishDelta: fishApplied,
      valveSurge,
      fishJustCompleted,
      bossJustCompleted,
      levelJustCompleted,
      comboX2Triggered,
      fishRewardCoins,
      fishRewardXp,
      levelRewardCoins,
      levelRewardXp
    };
  }

  // Interactive Episode 1 Brass Valve mechanic:
  // When boiler pressure >= 40%, player can turn the brass wheel to vent steam:
  //   - If Aquarium still needs fish, channels steam-drop to knock 1 fish pellet in (+1 fish) OR arms +2 Boss Surge on next match!
  //   - Gives immediate tactile response (< 150 ms) with meaningful timing choice!
  turnBrassValve(mode = 'auto') {
    if (this.completed) return { ok: false, reason: 'completed', pressure: this.valvePressure };
    if (this.valvePressure < 40) return { ok: false, reason: 'low_pressure', pressure: this.valvePressure };
    const wasHigh = this.valvePressure >= 80;
    this.valvePressure = Math.max(0, this.valvePressure - 55);
    this.valveTurns++;

    let bossDelta = 0;
    let fishDelta = 0;
    let boostArmed = false;

    if (mode === 'fish' || (mode === 'auto' && this.fishFed < this.spec.fishGoal && this.bossHits >= this.spec.bossGoal)) {
      const add = Math.min(this.spec.fishGoal - this.fishFed, wasHigh ? 2 : 1);
      this.fishFed += add;
      fishDelta = add;
    } else if (wasHigh && this.bossHits < this.spec.bossGoal) {
      const add = Math.min(this.spec.bossGoal - this.bossHits, 2);
      this.bossHits += add;
      bossDelta = add;
    } else {
      this.valveBoostCharges = Math.min(2, this.valveBoostCharges + 1);
      boostArmed = true;
    }

    let fishJustCompleted = false;
    let fishRewardCoins = 0;
    let fishRewardXp = 0;
    if (this.fishFed >= this.spec.fishGoal && !this.fishRewardClaimed) {
      this.fishRewardClaimed = true;
      fishJustCompleted = true;
      fishRewardCoins = 25;
      fishRewardXp = 30;
    }

    let bossJustCompleted = false;
    if (this.bossHits >= this.spec.bossGoal && !this.bossDoneNotified) {
      this.bossDoneNotified = true;
      bossJustCompleted = true;
    }

    let levelJustCompleted = false;
    let levelRewardCoins = 0;
    let levelRewardXp = 0;
    if (this.fulfilled && !this.completed) {
      this.completed = true;
      levelJustCompleted = true;
      levelRewardCoins = this.spec.rewardCoins;
      levelRewardXp = this.spec.rewardXp;
    }

    return {
      ok: true,
      wasHigh,
      pressure: this.valvePressure,
      bossDelta,
      fishDelta,
      boostArmed,
      fishJustCompleted,
      bossJustCompleted,
      levelJustCompleted,
      fishRewardCoins,
      fishRewardXp,
      levelRewardCoins,
      levelRewardXp
    };
  }

  // Direct Aquarium click: NO infinite coins/XP when full; consumes inventory treat when hungry!
  feedAquariumManual(inv) {
    if (this.fishFed >= this.spec.fishGoal) {
      return {
        status: 'full',
        consumed: null,
        fishDelta: 0,
        rewardCoins: 0,
        rewardXp: 0,
        fishJustCompleted: false,
        levelJustCompleted: false,
        levelRewardCoins: 0,
        levelRewardXp: 0
      };
    }
    let consumed = null;
    if (inv && (inv.gummyFish | 0) > 0) {
      inv.gummyFish--;
      consumed = 'gummyFish';
    } else if (inv && (inv.dryFood | 0) > 0) {
      inv.dryFood--;
      consumed = 'dryFood';
    }
    if (!consumed) {
      return {
        status: 'no_food',
        consumed: null,
        fishDelta: 0,
        rewardCoins: 0,
        rewardXp: 0,
        fishJustCompleted: false,
        levelJustCompleted: false,
        levelRewardCoins: 0,
        levelRewardXp: 0
      };
    }

    this.fishFed = Math.min(this.spec.fishGoal, this.fishFed + 1);
    let fishJustCompleted = false;
    let rewardCoins = 0;
    let rewardXp = 0;
    if (this.fishFed >= this.spec.fishGoal && !this.fishRewardClaimed) {
      this.fishRewardClaimed = true;
      fishJustCompleted = true;
      rewardCoins = 25;
      rewardXp = 30;
    }

    let levelJustCompleted = false;
    let levelRewardCoins = 0;
    let levelRewardXp = 0;
    if (this.fulfilled && !this.completed) {
      this.completed = true;
      levelJustCompleted = true;
      levelRewardCoins = this.spec.rewardCoins;
      levelRewardXp = this.spec.rewardXp;
    }

    return {
      status: 'fed',
      consumed,
      fishDelta: 1,
      rewardCoins,
      rewardXp,
      fishJustCompleted,
      levelJustCompleted,
      levelRewardCoins,
      levelRewardXp
    };
  }

  // Called strictly ONCE after the final cascade of a swap finishes settling!
  // Allows the final move's cascade to win BEFORE triggering a clean level retry.
  checkTurnEnd() {
    if (this.completed) return { retry: false, won: true };
    if (this.movesLeft <= 0) {
      this.retryMission();
      return { retry: true, won: false };
    }
    const ring=this.spec.quest?.ring;
    if(ring && this.ice.size){
      this.ice=new Map([...this.ice].map(([k])=>[ring[(ring.indexOf(k)+1)%ring.length],1]));
    }
    return { retry: false, won: false };
  }

  retryMission() {
    this.charge=0;
    this.resetQuest();
    this.missionToken++;
    this.movesLeft = this.spec.moves;
    this.bossHits = 0;
    this.fishFed = 0;
    this.fishRewardClaimed = false;
    this.bossDoneNotified = false;
    this.completed = false;
    this.comboMeter = 0;
    this.comboX2Moves = 0;
    this.valvePressure = 0;
    this.valveBoostCharges = 0;
    return this.getSnapshot();
  }

  advanceMission() {
    if(this.level>=LAST_LEVEL)return this.retryMission();
    this.level++;
    this.spec = getRoyalLevelSpec(this.level);
    this.charge=0;
    this.resetQuest();
    this.missionToken++;
    this.movesLeft = this.spec.moves;
    this.bossHits = 0;
    this.fishFed = 0;
    this.fishRewardClaimed = false;
    this.bossDoneNotified = false;
    this.completed = false;
    this.comboMeter = 0;
    this.comboX2Moves = 0;
    this.valvePressure = 0;
    this.valveBoostCharges = 0;
    return this.getSnapshot();
  }

  getSnapshot() {
    return {
      missionToken: this.missionToken,
      level: this.level,
      spec: this.spec,
      quest:this.spec.quest,progress:this.progress,charge:this.charge,
      movesLeft: this.movesLeft,
      bossHits: this.bossHits,
      bossGoal: this.spec.bossGoal,
      fishFed: this.fishFed,
      fishGoal: this.spec.fishGoal,
      valvePressure: this.valvePressure,
      valveBoostCharges: this.valveBoostCharges,
      comboMeter: this.comboMeter,
      comboX2Moves: this.comboX2Moves,
      completed: this.completed
    };
  }
}
