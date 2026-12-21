import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'../b9'
const sum=v=>v.reduce((a,b)=>a+b,0)
const fmt=x=>x==null?'—':Number(x.toFixed(2)).toString().replace('.',',')
const data={}
for(const id of process.argv.slice(3).length?process.argv.slice(3):['A','D','F']){
 for(const mode of ['blank','cold','warm','audio']){
  const file=dir+'/mem'+id+'-'+mode
  if(mode==='audio'&&!fs.existsSync(file+'.json'))continue
  const p=JSON.parse(fs.readFileSync(file+'.json'))
  const raw=JSON.parse(fs.readFileSync(file+'-dump.json')).map(e=>({pid:e.pid,...e.args.dumps}))
  const hex=v=>v.length?sum(v.map(x=>parseInt(x,16)))/1048576:null
  const keys=new Map(p.processes.map(p=>[p.id,p.type]))
  // The trace service can spawn after the preceding ps snapshot.
  const dumps=raw.filter(d=>keys.has(d.pid)&&!keys.get(d.pid).includes('TracingService'))
  const rss=k=>sum(p.processes.filter(p=>!k||p.type===k).map(p=>p.rss))
  const priv=k=>hex(dumps.filter(d=>!k||keys.get(d.pid)===k).map(d=>d.process_totals?.private_footprint_bytes).filter(Boolean))
  const alloc=(k,attr='size')=>hex(dumps.map(d=>d.allocators?.[k]?.attrs?.[attr]?.value).filter(Boolean))
  assert.equal(dumps.filter(d=>d.process_totals).length,p.processes.filter(p=>!p.type.includes('TracingService')).length)
  data[id+' '+mode]={
   'RSS summa¹':rss(),'Browser RSS':rss('browser'),'Renderer RSS':rss('renderer'),'GPU RSS':rss('GPU'),
   'Privātā atmiņa kopā':priv(),'Browser privātā':priv('browser'),'Renderer privātā':priv('renderer'),'GPU privātā':priv('GPU'),
   'Koplietotie piešķīrumi²':alloc('shared_memory','effective_size'),
   'JS heap pēc GC':p.heap/1048576,'V8':alloc('v8'),'Blink GC³':alloc('blink_gc'),
   'DOM mezgli, skaits':p.nodes,'Atvienotie koki, skaits':p.detached?.length,
   'Attēli kompozitorā':alloc('cc/image_memory'),'Attēli Web cache':alloc('web_cache/Image_resources'),
   'Canvas':alloc('canvas'),'GPU shared images':alloc('gpu/shared_images'),'Skia GPU':alloc('skia/gpu_resources'),
   'Kompozitora flīzes':alloc('cc/tile_memory'),'Pārlūka Web cache':alloc('web_cache'),
   'Worker skaits':p.workers.length,'Worker V8':alloc('v8/workers'),'Worker Blink GC':alloc('blink_gc/workers'),
   'AudioContext izveides':p.audio,'Cache Storage ieraksti':sum(p.entries.map(e=>e[1]))}
 }
}
console.log('# Atmiņa · MiB, izņemot skaitītājus\n')
console.log('| Rādītājs | '+Object.keys(data).join(' | ')+' |')
console.log('|---|'+Object.keys(data).map(()=>'---|').join(''))
for(const k of Object.keys(Object.values(data)[0]))console.log('| '+k+' | '+Object.values(data).map(d=>fmt(d[k])).join(' | ')+' |')
for(const [id,x] of Object.entries(data))if(!id.endsWith('blank')){
 const base=data[id[0]+' blank']
 console.log('\n'+id+' virs tukša pārlūka, privātā atmiņa '+fmt(x['Privātā atmiņa kopā']-base['Privātā atmiņa kopā'])+' MiB, no tās renderētāji '+fmt(x['Renderer privātā']-base['Renderer privātā'])+' MiB.')
}
console.log('\n¹ RSS saskaita procesus ar koplietoto lapu atkārtojumiem. Pirms RG, pēc pirmās atvēršanas un pēc pārlādes katrā būvē izmērīts viens momentuzņēmums. Privātā atmiņa un piešķīrumi izslēdz diagnostikas TracingService procesu. Privāto pieaugumu iegūst no tā paša pārlūka procesa grupas private_footprint_bytes starpības pret tukšu logu.\n\n² Chrome memory-infra shared_memory effective_size ir sadalītāja uzskaite pēc attiecināšanas, ne pilna OS koplietotā RAM. To nepieskaita privātajai. Arī citi piešķīrumi pārklājas. GPU procesam, virsmām un tekstūrām var būt kopīga fiziskā atmiņa.\n\n³ Blink GC satur arī citus objektus. Precīzi tikai DOM baiti, visu dekodēto attēlu summa, audio draivera buferi, atsevišķa VRAM un izolēts SW procesa apjoms nav pieejami šajos datos. Svītra ir neziņota vērtība. Audio kolonnā atskaņots vietējs MP3 ar vizualizāciju. Pārējos paraugos radio un spēles ir aizvērtas.')
