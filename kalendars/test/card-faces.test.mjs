import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import '../js/card-face-model.js';

const M = globalThis.MinkaCardFaceModel;
const source = await readFile(new URL('../../cloudflare/minka-api/src/index.js', import.meta.url), 'utf8');
const worker = new Function(source.replace('export default worker;', 'return worker;'))();
function fixture() {
  const values = new Map();
  const env = { APP_PASSWORD: 'fixture', MINKA_EMOJI: {
    get: async key => values.get(key), put: async (key, value) => values.set(key, value), delete: async key => values.delete(key)
  } };
  return (skin, method = 'POST') => worker.fetch(new Request('https://example.test/api/skins', {
    method, headers: { authorization: 'Bearer fixture', 'content-type': 'application/json' },
    ...(method === 'POST' ? { body: JSON.stringify({ worker: 'ALPHA TEST', skin }) } : {})
  }), env, {});
}

test('each face preserves custom positions, visibility, colour and image crop across storage', () => {
  for (const face of M.faces) {
    const value = M.preset(face);
    Object.assign(value, { tint: 'abcdef', metal: 11, finish: 2, imageX: 0, imageY: 100, imageZoom: 180 });
    value.parts.hours = [95, 5, 170, 1];
    value.parts.clock = [50, 80, 50, 1];
    value.parts.coffee[3] = 0;
    assert.deepEqual(M.unpack(M.pack(value)), value);
  }
});

test('changing presets retains chosen materials but resets the element layout', () => {
  const original = M.preset('photo');
  original.parts.hours[0] = 5;
  original.tint = '123456'; original.metal = 10;
  const next = M.preset('orbit', original);
  assert.equal(next.tint, '123456'); assert.equal(next.metal, 10);
  assert.deepEqual(next.parts, M.preset('orbit').parts);
  assert.equal(original.parts.hours[0], 5);
});

test('invalid local values are bounded without overriding chosen visibility', () => {
  const value = M.clean({ tint: 'url(evil)', imageZoom: 999, parts: { hours: [-100, Infinity, 999, 0], name: [50, 50, 100, 0] } });
  assert.equal(value.tint, 'd5e6ef'); assert.equal(value.imageZoom, 180);
  assert.deepEqual(value.parts.hours, [5, 50, 300, 0]);   // the classic grid's number zone is centred at y 50
  assert.equal(value.parts.name[3], 0);
});

test('every default style includes the person emoji', () => {
  // Galva un kakls is a picture card: the emoji is off there by choice (it can be switched on)
  for (const face of M.faces) assert.equal(M.preset(face).parts.emoji[3], face === 'headneck' ? 0 : 1);
});

test('Galva un kakls packs and unpacks (face index past f)', () => {
  const v = M.preset('headneck');
  assert.equal(M.unpack(M.pack(v)).face, 'headneck');
});

test('old symbol defaults move beside the numeral while custom positions and visibility survive', () => {
  const face=M.preset('classic');
  Object.assign(face.parts,{coffee:[23,13,80,1],name:[50,77,72,1],month:[81,85,65,0],moon:[82,39,90,0]});
  const upgraded=M.unpack(M.pack(face));
  assert.notDeepEqual(upgraded.parts.moon.slice(0,3),[82,39,90]);
  assert.equal(upgraded.parts.moon[3],0);
  face.parts.moon=[30,62,140,1];
  assert.deepEqual(M.unpack(M.pack(face)).parts.moon,face.parts.moon);
  // The sun/moon has its own spot on each face's grid (top row or beside the number),
  // wherever the number is; only a moon the person moved keeps its own place.
  assert.deepEqual(M.symbolPlacement({hours:[68,39,105,1]},'photo'),[16,32,70,1]);
  assert.deepEqual(M.symbolPlacement({hours:[58,28,100,1]},'classic'),[15,16,70,1]);
  for(const f of M.faces){const q=M.symbolPlacement({hours:[50,50,100,1]},f);assert.ok(q[0]>=5&&q[0]<=95&&q[1]>=5&&q[1]<=95,f);}
  const moved=M.clean({...face,parts:{...face.parts,hours:[60,55,120,1]}});
  assert.deepEqual(moved.parts.moon,[30,62,140,1]);
});

test('shift symbols distinguish day, overnight and 24 hour duties including effective overrides', async () => {
  const calendar=await readFile(new URL('../js/calendar.js',import.meta.url),'utf8');
  const fn=calendar.slice(calendar.indexOf('  function getDutyPeriod('),calendar.indexOf('  // Compute real shift end'));
  const period=new Function('getDutyShiftType','getDutyShiftHours','getDutyStartTime','getDutyEndTime',fn+';return getDutyPeriod;')(
    w=>w.__minkaDutyType||w.type||'',w=>w.hours,w=>w.start||'',w=>w.end||''
  );
  assert.equal(period({hours:12,start:'20:00',end:'08:00'}),'night');
  assert.equal(period({hours:15,start:'17:00',end:'08:00'}),'night');
  assert.equal(period({hours:9,start:'08:00',end:'17:00'}),'day');
  assert.equal(period({hours:12,type:'NAKTS'}),'night');
  assert.equal(period({hours:24,start:'08:00',end:'08:00'}),'mixed');
  assert.equal(period({hours:12}),'mixed');
  assert.equal(period({hours:24,type:'DIENA',__minkaDutyType:'NAKTS'}),'night');
});

test('v1 saved cards retain all existing elements and upgrade to an independent moon', async () => {
  const request=fixture();
  const original=M.preset('photo');
  original.coffeeMode=1;   // v1 looks predate the coffee setting: they always showed − / +
  original.parts.month[3]=0;
  original.parts.hours=[68,38,130,1];
  const fields=M.pack(original).split('~');fields[0]='1';fields.pop();
  const legacy=fields.join('~');
  assert.deepEqual(M.unpack(legacy),original);
  assert.equal((await request('wf:'+legacy)).status,200);
  const next=M.unpack(legacy);next.parts.moon=[77,17,135,0];
  const packed=M.pack(next);
  assert.equal(packed.split('~').length,18);
  assert.equal((await request('wf:'+packed)).status,200);
  const stored=(await (await request(undefined,'GET')).json())['ALPHA TEST'];
  assert.deepEqual(M.unpack(stored.slice(3)),next);
  next.parts.moon[3]=1;
  assert.equal(next.parts.month[3],0);
  assert.deepEqual(next.parts.hours,original.parts.hours);
  for(const bad of [packed.replace(/^2~/,'1~'),legacy.replace(/^1~/,'2~'),packed.replace(/77,17,135,0$/,'77,17,171,1')]){
    assert.equal(M.unpack(bad),null);
    assert.equal((await request('wf:'+bad)).status,400);
  }
});

test('coffee presentation and contrast survive API storage and legacy defaults', async () => {
  const request=fixture();
  for(const mode of [0,1])for(const contrast of [0,1,2]){
    const face=M.preset('photo');face.coffeeMode=mode;face.coffeeContrast=contrast;face.coffeeExplicit=mode;
    face.parts.coffee=[34,27,120,1];
    const packed=M.pack(face);
    assert.deepEqual(M.unpack(packed),face);
    assert.equal((await request('wf:'+packed)).status,200);
    const stored=(await (await request(undefined,'GET')).json())['ALPHA TEST'];
    assert.deepEqual(M.unpack(stored.slice(3)),face);
    assert.equal(M.preset('classic',face).coffeeMode,mode);
    assert.equal(M.preset('classic',face).coffeeContrast,contrast);
  }
  // A new arrangement starts with the compact cup (a tap opens − / +): the wide control
  // does not fit the grid beside the number. A chosen "always − / +" is kept (loop above).
  const old=M.unpack(M.pack(M.preset('classic')));
  assert.equal(old.coffeeMode,0);assert.equal(old.coffeeContrast,0);
  assert.equal(M.effectiveCoffeeMode(old),0);
  // Legacy saves still round-trip, but no longer imply an explicit pinned stepper.
  const stored=M.clean({face:'classic',coffeeMode:1});
  const encoded = M.pack(stored);
  assert.equal(M.effectiveCoffeeMode(stored),0);
  assert.equal(M.effectiveCoffeeMode(M.unpack(encoded)),0);
  assert.equal(M.pack(M.displayLayout(M.unpack(encoded))),encoded);
  assert.deepEqual(M.displayLayout(stored).parts.coffee,old.parts.coffee);
  assert.equal(M.effectiveCoffeeMode({...stored,coffeeExplicit:1}),0);
  // /rad: nobody chose, so the coffee icon that opens into − / + is shown; a
  // chosen "always − / +" is kept.
  globalThis.MINKA_APP='rad';
  try{
    assert.equal(M.effectiveCoffeeMode(old),0);
    const always=M.preset('classic');always.coffeeMode=1;always.coffeeExplicit=1;
    assert.equal(M.effectiveCoffeeMode(M.unpack(M.pack(always))),1);
  }finally{delete globalThis.MINKA_APP;}
  const face=M.preset('photo');face.coffeeMode=0;
  for(const index of [18,19])for(const invalid of ['3','-1','true','url(x)']){
    const fields=M.pack(face).split('~');fields[index]=invalid;
    assert.equal(M.unpack(fields.join('~')),null);
    assert.equal((await request('wf:'+fields.join('~'))).status,400);
  }
});

test('adaptive coffee surfaces maintain readable contrast on light and dark palettes', () => {
  const luminance=rgb=>rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
  for(const r of [0,128,255])for(const g of [0,128,255])for(const b of [0,128,255]){
    const colors=M.coffeeColors([r,g,b].join(','));
    const bg=luminance(colors.background.match(/\d+/g).map(Number));
    const fg=luminance(colors.foreground.slice(1).match(/../g).map(v=>parseInt(v,16)));
    assert.ok((Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05)>=7);
    const tinted=M.coffeeColors([r,g,b].join(','),true);
    const tb=luminance(tinted.background.match(/\d+/g).map(Number)),tf=luminance(tinted.foreground.match(/\d+/g).map(Number));
    assert.ok((Math.max(tb,tf)+.05)/(Math.min(tb,tf)+.05)>=4.5);
  }
});

test('a corner widget is moved inside the rounded frame without changing visibility', () => {
  const p=M.fitPart([84,13,90,1],28,34);
  assert.ok(p[0]<=80 && p[1]>=25);
  assert.equal(p[2],90);
  assert.equal(p[3],1);
  for(const x of [p[0]-14,p[0]+14])for(const y of [p[1]-17,p[1]+17]){
    const cx=x<22?22:x>78?78:x,cy=y<22?22:y>78?78:y;
    assert.ok(Math.hypot(x-cx,y-cy)<=18);
  }
});

test('oversized numerals fit while an already safe element keeps its position', () => {
  const p=M.fitPart([95,5,170,1],120,100);
  assert.ok(p[2]<170);
  assert.ok(p[0]+120*p[2]/170/2<=96);
  assert.ok(p[1]-100*p[2]/170/2>=4);
  assert.deepEqual(M.fitPart([50,50,100,0],20,20),[50,50,100,0]);
});

test('manual numeral enlargement survives dragging and storage; fitting is explicit', async () => {
  const request=fixture(),face=M.preset('photo');
  face.parts.hours=[62,40,300,1];
  assert.deepEqual(M.fitPart(face.parts.hours,160,182,true),face.parts.hours);
  assert.ok(M.fitPart(face.parts.hours,160,182)[2]<300);
  const skin='wf:'+M.pack(face);
  assert.equal((await request(skin)).status,200);
  const saved=(await (await request(undefined,'GET')).json())['ALPHA TEST'];
  assert.deepEqual(M.unpack(saved.slice(3)).parts.hours,[62,40,300,1]);
  const tooLarge=skin.replace('62,40,300,1','62,40,301,1');
  assert.equal(M.unpack(tooLarge.slice(3)),null);
  assert.equal((await request(tooLarge)).status,400);
});

test('every element can be removed, stored and restored without losing its position', async () => {
  const request = fixture();
  const face = M.preset('photo');
  for (const part of M.parts) face.parts[part][3] = 0;
  const hidden = M.pack(face);
  assert.deepEqual(M.unpack(hidden), face);
  assert.equal((await request('wf:' + hidden)).status, 200);
  const restored = M.unpack((await (await request(undefined, 'GET')).json())['ALPHA TEST'].slice(3));
  for (const part of M.parts) {
    assert.equal(restored.parts[part][3], 0);
    restored.parts[part][3] = 1;
    assert.deepEqual(restored.parts[part].slice(0, 3), M.preset('photo').parts[part].slice(0, 3));
  }
  assert.equal((await request('wf:' + M.pack(restored))).status, 200);
});

test('API persists complete legacy appearance plus face and decoration, and can reset it', async () => {
  const request = fixture();
  const legacy = 'img:forest;txt:255,255,255;num:110,231,183;na:0.8;em:0.3;emn:1;fx:glow;fxs:1.2;av:1;ad:object-crystal-cat,100,l,0,0';
  for (const skin of [legacy, ...M.faces.map(face => legacy + ';wf:' + M.pack(M.preset(face)))]) {
    const response = await request(skin);
    assert.equal(response.status, 200, await response.text());
    assert.equal((await (await request(undefined, 'GET')).json())['ALPHA TEST'], skin);
  }
  assert.equal((await request(null)).status, 200);
  assert.deepEqual(await (await request(undefined, 'GET')).json(), {});
});

test('API and decoder reject malformed and out of range layouts without overwriting saved data', async () => {
  const request = fixture();
  const v2 = M.preset('photo'); v2.coffeeMode = 1;   // the v2 format (no coffee fields) these mutations are written for
  const valid = M.pack(v2);
  const mutations = [[0,'3'],[1,'10'],[2,'url(x)'],[3,'24'],[4,'9'],[5,'101'],[6,'-1'],[7,'99'],[8,'50,50,100,2'],[9,'50,50,100,-1'],[10,'50,50,171,1'],[11,'00,50,100,1']];
  await request('grad:menta');
  for (const [index, replacement] of mutations) {
    const fields = valid.split('~'); fields[index] = replacement;
    const bad = fields.join('~');
    assert.equal(M.unpack(bad), null);
    assert.equal((await request('wf:' + bad)).status, 400);
  }
  for (const bad of ['wf:' + valid + ';wf:' + valid, 'wf:' + valid + ';background:url(evil)', 'wf:' + valid + ';dp:0;dp:0', 'wf:' + valid + ';dp:2', 'wf:' + valid.slice(0, -1)]) {
    assert.equal((await request(bad)).status, 400);
  }
  assert.equal((await (await request(undefined, 'GET')).json())['ALPHA TEST'], 'grad:menta');
});

test('all material bundles have local lightweight assets and API-compatible appearance data', async () => {
  await import('../js/card-materials.js');
  const request = fixture();
  const ids = new Set();
  for (const material of globalThis.MinkaCardMaterials) {
    assert.ok(!ids.has(material.id), material.id); ids.add(material.id);
    const asset = await readFile(new URL('../' + material.path, import.meta.url));
    if(material.kind==='depth'){
      assert.ok(asset.length<125000,material.id);
      assert.equal(asset.toString('ascii',8,12),'WEBP');
    }else{
      assert.ok(asset.length<10000,material.id);
      assert.doesNotMatch(asset.toString(),/<(?:script|filter|animate|image)\b|(?:href|src)=/i);
    }
    const face = Object.assign(M.preset(material.face), {tint:material.tint,metal:material.metal,finish:material.finish});
    if(material.hours)face.parts.hours=material.hours.slice();
    Object.assign(face.parts,material.parts||{});
    // Stored as cleaned: a sun/moon a bundle put on the coffee cup moves beside it.
    assert.deepEqual(M.unpack(M.pack(face)),M.clean(face),material.id);
    const mo=M.clean(face).parts.moon,cf=face.parts.coffee;
    assert.ok(!(cf[3]&&Math.abs(mo[0]-cf[0])<15&&Math.abs(mo[1]-cf[1])<13),material.id+' moon on coffee');
    assert.equal(face.parts.emoji[3],1,material.id);
    if(material.foreground){const front=await readFile(new URL('../'+material.foreground,import.meta.url),'utf8');assert.ok(front.length<10000);assert.doesNotMatch(front,/<(?:filter|animate|script|image)\b/);}
    const skin = 'img:' + material.id + ';wf:' + M.pack(face) + ';dp:0;av:1;ad:charm-paw,140,l,0,0';
    const response = await request(skin);
    assert.equal(response.status, 200, material.id + ': ' + await response.text());
    assert.equal((await (await request(undefined,'GET')).json())['ALPHA TEST'], skin);
  }
  assert.equal(ids.size, 17);
  const aliases=globalThis.MinkaCardMaterials.flatMap(m=>m.legacyIds||[]);
  assert.equal(aliases.length,20);
  for(const id of aliases)assert.ok(globalThis.MinkaFindCardMaterial(id).id.startsWith('photo-'));
});

 test('all six finishes persist through API without changing hidden elements or background', async () => {
  const request = fixture();
  for (const style of M.faces) for (let finish = 0; finish <= 5; finish++) {
    const face = M.preset(style); face.finish = finish; face.parts.month[3] = 0;
    const skin = 'img:photo-magnolia;wf:' + M.pack(face);
    assert.deepEqual(M.unpack(M.pack(face)), face);
    assert.equal((await request(skin)).status, 200);
    assert.equal((await (await request(undefined, 'GET')).json())['ALPHA TEST'], skin);
  }
});

test('per-element colours and the whole-card look survive storage, default off, and reject bad values', async () => {
  const request=fixture();
  const face=M.preset('photo');face.colors.hours='ff5c5c';face.colors.name='1fe091';face.fullTintMode=3;face.fullTintHue=312;face.fullTintIntensity=62;face.fullTintAuto=1;face.fullTintScheme=2;
  const packed=M.pack(face);
  assert.equal(packed.split('~')[0],'4');
  assert.deepEqual(M.unpack(packed),face);
  assert.equal((await request('wf:'+packed)).status,200);
  const stored=(await (await request(undefined,'GET')).json())['ALPHA TEST'];
  assert.deepEqual(M.unpack(stored.slice(3)),face);
  // Colours follow a face change; with no colours and the default look it drops back to v2.
  assert.equal(M.preset('classic',face).colors.hours,'ff5c5c');
  assert.equal(M.preset('classic',face).fullTintMode,3);
  const plain=M.clean(Object.assign({},face,{colors:{},fullTintMode:0,coffeeMode:1}));
  assert.equal(M.pack(plain).split('~')[0],'2');
  assert.equal(M.unpack(M.pack(M.preset('classic'))).fullTintMode,0);
  for(const [index,invalid] of [[20,'red,-,-,-,-,-,-,-,-,-'],[20,'ff5c5c'],[21,'4,10,10,0,0'],[21,'3,361,10,0,0'],[21,'3,10,101,0,0'],[21,'3,10,10,2,0'],[21,'3,10,10,0,3'],[21,'3,10,10,0']]){
    const fields=packed.split('~');fields[index]=invalid;
    assert.equal(M.unpack(fields.join('~')),null);
    assert.equal((await request('wf:'+fields.join('~'))).status,400);
  }
});
test('per-element fonts survive storage (v6), default empty, bad letters rejected; the API accepts them', async () => {
  const f = M.preset('classic');
  assert.equal(M.pack(f).split('~')[0] === '6', false);
  f.fonts.name = 'c'; f.fonts.month = 'x'; f.fonts.hours = 'c';   // hours is not a text part: dropped
  const t = M.pack(f), u = M.unpack(t);
  assert.equal(t.split('~')[0], '6');
  assert.equal(u.fonts.name, 'c'); assert.equal(u.fonts.month, 'x'); assert.equal(u.fonts.hours, '');
  assert.equal(M.unpack(t.replace(/~[0xcnzrbkadlpe]{10}$/, '~0q00000000')), null);
  const src = await readFile(new URL('../../cloudflare/minka-api/src/index.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('function validCardFacePart'), src.indexOf('function cleanSkinValue'));
  const valid = new Function(body + '; return validCardFacePart;')();
  assert.equal(valid('wf:' + t), true);
  assert.equal(valid('wf:' + t.replace(/~[0xcnzrbkadlpe]{10}$/, '~0q00000000')), false);
});

test('skin revisions follow their KV value, including unversioned data and resets', async () => {
  let value='{"A":"img:1"}', metadata=null;
  const env = { APP_PASSWORD:'fixture', MINKA_EMOJI:{
    get:async()=>value, getWithMetadata:async()=>({value,metadata}),
    put:async(k,v,options)=>{ value=v; metadata=options.metadata; }
  }};
  const call = (rev, body) => worker.fetch(new Request('https://example.test/api/skins?rev='+rev,{
    headers:{authorization:'Bearer fixture','content-type':'application/json'},
    ...(body ? {method:'POST',body:JSON.stringify(body)} : {})
  }),env,{});
  assert.equal(await (await call('')).text(),value);
  assert.equal((await call('',{worker:'ALPHA TEST',skin:'img:1'})).status,200);
  const rev=(await call('')).headers.get('x-rg-revision');
  assert.ok(rev);
  assert.equal((await call(rev)).status,204);
  assert.equal((await call('',{worker:'ALPHA TEST',skin:null})).status,200);
  assert.equal((await call(rev)).status,200);
});

test('RG opens coffee at the cup even for saved pinned layouts, without altering /rad', () => {
  for (const face of M.faces) {
    const compact = M.preset(face);
    const previous = globalThis.MINKA_APP;
    let open;
    try {
      globalThis.MINKA_APP = 'rad';
      open = M.preset(face, { ...compact, coffeeMode: 1, coffeeExplicit: 1 });
      assert.equal(M.effectiveCoffeeMode(open), 1);
      if (['classic','gameboy','dither','ticket','stone','lines'].includes(face))
        assert.notDeepEqual(open.parts.coffee, compact.parts.coffee, face);
    } finally {
      if (previous === undefined) delete globalThis.MINKA_APP;
      else globalThis.MINKA_APP = previous;
    }
    const before=M.pack(open);
    const restored=M.displayLayout(M.unpack(before));
    assert.equal(M.effectiveCoffeeMode(restored),0,face);
    assert.deepEqual(restored.parts.coffee,compact.parts.coffee,face);
    assert.equal(M.pack(open),before);
    open.parts.coffee = [55,87,67,1];
    open.parts.hours = [41,47,58,1];
    const custom=M.displayLayout(open);
    assert.deepEqual(custom.parts.coffee, [55,87,67,1]);
    assert.deepEqual(custom.parts.hours, [41,47,58,1]);
  }
});

test('legacy console controls and pinned steppers project without rewriting a save', () => {
  const consoleFace = M.preset('gameboy');
  consoleFace.parts.coffee = [28,89,76,1];
  consoleFace.parts.emoji = [79,89,76,0];
  const before = M.pack(consoleFace);
  const projected = M.displayLayout(consoleFace);
  assert.deepEqual(projected.parts.coffee, [28,88,84,1]);
  assert.deepEqual(projected.parts.emoji, [71,88,72,0]);
  assert.equal(M.pack(consoleFace), before);
  assert.equal(M.pack(M.unpack(before)), before);
  for (const face of ['classic','gameboy','stone','ticket','lines','dither']) {
    const saved = M.preset(face);
    saved.coffeeMode = saved.coffeeExplicit = 1;
    assert.deepEqual(M.displayLayout(saved).parts.coffee, M.preset(face,saved).parts.coffee);
    saved.parts.coffee = [42,75,60,1];
    assert.deepEqual(M.displayLayout(saved).parts, saved.parts);
  }
});
