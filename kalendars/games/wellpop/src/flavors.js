// Five matchable silhouettes per recipe. Props are separate from ingredient colors.
export const MENUS = {
  gelato: ['Saldējuma ieleja','pinkcone cocoa pistachio icepop sundae','#6286be','#dc2869'],
  citrus: ['Limonādes dārzs','cooler mint grapefruit cube lime','#267798','#dd8014'],
  garden: ['Medus pļava','bee daisy honey violet leaves','#41685c','#e48317'],
  lagoon: ['Pērļu lagūna','shell starfish gem turtle coral','#15558d','#018fa7'],
  orbit: ['Zvaigžņu ceptuve','moon planet cookie comet crystal','#373477','#7642cb'],
  picnic: ['Sakuru pikniks','rice salmon maki shrimp beans','#685582','#bc3157'],
  dusk: ['Spoku virtuve','pumpkin ghost bat toffee potion','#402b64','#b33b86']
};
const labels={
  pinkcone:'Zemeņu saldējums',cocoa:'Šokolādes saldējums',pistachio:'Pistāciju saldējums',
  vanilla:'Vaniļas saldējums',icepop:'Augļu saldējums',sandwich:'Saldējuma cepums',
  sundae:'Deserts',cherry:'Ķirši',waffle:'Vafeles',frostberry:'Saldētas ogas',
  cooler:'Limonāde',mint:'Piparmētra',grapefruit:'Greipfrūts',cube:'Ledus',lime:'Laims',
  lemonade:'Limonādes pudele',citrus:'Citrona šķēle',press:'Sulu spiede',frostlemon:'Sasalis citrons',crack:'Ieplaisājis ledus',
  bee:'Bites',daisy:'Margrietiņas',honey:'Medus',violet:'Vijolītes',leaves:'Lapas',
  turtle:'Bruņurupucis',comet:'Komēta',
  shell:'Gliemežvāki',starfish:'Jūras zvaigznes',gem:'Kristāli',pearl:'Pērles',coral:'Koraļļi',
  moon:'Mēness',planet:'Planētas',cookie:'Zvaigznes',rocket:'Raķetes',crystal:'Ametisti',
  rice:'Rīsu bumbiņas',salmon:'Lasis',maki:'Maki',shrimp:'Garneles',beans:'Edamame',
  pumpkin:'Ķirbji',ghost:'Spoki',bat:'Sikspārņi',toffee:'Karamele',potion:'Burvju dzira'
};
const colors={
  gelato:['ff6093','b9633f','7fac2a','ffaa24','ee3261'],
  citrus:['ffcd12','169453','f66433','68dfff','97d620'],
  garden:['ffa918','fffcec','ff8015','af4aee','6aca2b'],
  lagoon:['ff87b1','ff933d','33d5fc','fcf3e7','ff413a'],
  orbit:['ffe02c','45acff','ff6596','ff4633','9150ff'],
  picnic:['fffbea','ff647a','60345b','ff8413','70c82f'],
  dusk:['ff8012','fcf8ff','8953da','ffdf29','73ec23']
};
export const INGREDIENTS={};
for(const [id,name] of Object.entries(labels)){
  const menu=({pearl:'lagoon',rocket:'orbit'})[id] || Object.keys(MENUS).find(k=>MENUS[k][1].split(' ').includes(id)) ||
    (['vanilla','sandwich','cherry','waffle','frostberry'].includes(id)?'gelato':'citrus');
  const hex=({turtle:"83d133",comet:"ff6232",pearl:"fff2d6",rocket:"ff6232"})[id] || colors[menu][MENUS[menu][1].split(' ').indexOf(id)] || 'ffce45';
  INGREDIENTS[id]={id,name,menu,icon:'./assets/'+id+(['turtle','comet','toffee'].includes(id)?'.svg':'.webp'),color:parseInt(hex,16),
    hex:'#'+hex,glow:'#fff7a4',emissive:0x442018};
}
const themes=Object.keys(MENUS);
export function menuAt(lv){
  if(lv>=2&&lv<=8)return themes[lv-2];
  if(lv===42)return 'gelato';
  if(lv===68)return 'citrus';
  // Three guest menus per ten levels, rotated between chapters.
  const slot=[2,5,8].indexOf(lv%10);
  return slot<0 ? null : themes[(Math.floor(lv/10)*3+slot)%themes.length];
}

export function flavorFace(fc,menu){
  if(!menu)return fc;
  const {level:lv,index:i}=fc;
  const [,list,,accent]=MENUS[menu];
  const fruits=list.split(' ');
  const tier=Math.floor(lv/200), cycle=Math.floor(lv/10);
  Object.assign(fc,{menu,fruits,themeHex:accent,fillColor:parseInt(accent.slice(1),16),
    targetFruit:fruits[0],shortName:MENUS[menu][0]});
  if(fc.bottles)return fc;
  const set=(mode,shape,goals,more={})=>{
    Object.assign(fc,{mechanic:mode,shapeId:shape,iceCount:0,crateCount:0,lockCount:0,
      syrupCount:0,dropCount:0,portalMode:false,gravityDir:'down',
      moves:Math.max(14,19-tier)+i,goals:goals.map(([fruit,count])=>({fruit,count})),...more});
  };
  const n=8+tier*2+2*i;
  const corners=[[1,2],[5,7],[1,7],[5,2],[3,4],[3,5]];
  const prop=(id,spots,hp=1)=>({prop:id,spots,hp});
  const stock=3+Math.min(3,tier+i);
  const feature=lv===42||lv===68;
  if(menu==='gelato'){
    fc.startPrism=lv===2 && i===1;
    if(i===0&&feature){
      fc.fruits=['pinkcone','cherry','pistachio','icepop','sandwich'];
      set('parlour','classic',[['pinkcone',15],['cherry',8]],{moves:22,gravityDir:'up',
        ...prop('waffle',[[3,2],[4,1],[3,4],[4,4],[5,8]]),iceCount:3});
    }else if((i===1&&!feature) || i===2){
      fc.fruits=['vanilla','cocoa','pistachio','pinkcone','sandwich'];
      set('delivery','classic',[['vanilla',n]],{dropCount:lv<20?1:2,dropIcon:'cherry',starDistance:3,moves:22});
    }else if(i===1 || i===0&&cycle%2===1){
      set('thaw','scoop',[['frostberry',stock]],prop('frostberry',corners.slice(0,stock),2));
    }else{
      set('waffle','classic',[['waffle',stock],['pinkcone',n+3]],prop('waffle',corners.slice(0,stock)));
    }
  }else if(menu==='citrus'){
    if(i===0&&feature){
      set('lemonade','classic',[['cooler',12],['mint',10]],{moves:20,iceCount:4,
        ...prop('press',[[5,4],[2,5]])});
    }else if(i===2){
      set('refill','bridge',[['lime',n],['grapefruit',n+2]],{portalMode:true,gravityDir:'right',startSpecials:2});
    }else if(i===0 || i===3){
      const sites=[[1,3],[5,6],[3,1],[3,8]].slice(0,2+Math.min(2,tier+i));
      set('squeeze','citrus',[['press',sites.length],['cooler',n+3]],prop('press',sites));
    }else{
      fc.fruits=['lemonade','mint','grapefruit','citrus','lime'];
      set('thaw','classic',[['frostlemon',stock],['mint',n]],{...prop('frostlemon',corners.slice(0,stock),2),moves:23});
    }
  }else if(menu==='garden'){
    if(i===0){
      fc.fruits=['bee','leaves','honey','violet','daisy'];
      set('pollinate','hive',[['honey',n],['bee',n]],{pollen:true});
    }else set('honey','bridge',[['daisy',n+5],['violet',n]],{syrupCount:3,gravityDir:'up'});
  }else if(menu==='lagoon'){
    if(i===0){
      fc.fruits=['shell','starfish','gem','coral','turtle'];
      set('pearls','classic',[['shell',n]],{gravityDir:'up',dropIcon:'pearl',dropCount:2,starDistance:3,moves:23});
    }else set('reefs','falls',[['gem',n],['coral',n+4]],{portalMode:true,iceCount:4});
  }else if(menu==='orbit'){
    if(i===0){
      fc.fruits=['moon','planet','cookie','crystal','comet'];
      set('launch','orbit',[['rocket',stock],['moon',n]],{...prop('rocket',corners.slice(0,stock)),gravityDir:'left'});
    }else set('orbit',i%2?'no_corners':'steps',[[fruits[i],n+3],['moon',n]],{gravityDir:['down','right','up','left'][i],startSpecials:i});
  }else if(menu==='picnic'){
    const order=[0,1,2].map(j=>[fruits[(j+i+cycle)%5],4+tier+i]);
    set('order',i?'steps':'bento',order,{sequential:true,moves:23,gravityDir:i?'left':'down'});
  }else if(menu==='dusk'){
    if(i===0)set('brew','cauldron',[['potion',n+4],['ghost',n+5]],{brew:true});
    else set('haunt','heart',[['pumpkin',n],['bat',n+3]],{lockCount:4,gravityDir:'up'});
  }
  fc.targetCount=fc.goals.reduce((sum,g)=>sum+g.count,0);
  fc.targetFruit=fc.goals.find(g=>fc.fruits.includes(g.fruit))?.fruit||fc.fruits[0];
  return fc;
}

export function tileArt(tile,ingredient){
  if(tile.art)return tile.art.startsWith('frost') && tile.hp===1?'crack':tile.art;
  if(tile.bottle)return 'nectar';
  return ['crate','drop','bomb'].includes(tile.s)?tile.s:ingredient;
}

export const clues={
  waffle:'Saliec 3 pie vafeles',
  delivery:'Nogādā ķiršus apakšā',
  thaw:'Trāpi ledum divreiz',
  squeeze:'Spiede notīra rindu',
  pollinate:'Bites vāc ziedus',
  pearls:'Pacel pērles augšā',
  launch:'Raķete notīra kolonnu',
  order:'Savāc pēc kārtas',
  brew:'Dzira ķer spokus'
};
