import fs from 'node:fs'
import assert from 'node:assert/strict'
import {SourceMap} from 'node:module'
const dir=(process.argv[2]||'../b9')+'/'
const json=p=>JSON.parse(fs.readFileSync(dir+p,'utf8'))
const rows=p=>fs.readFileSync(dir+p+'.jsonl','utf8').trim().split('\n').map(l=>JSON.parse(l))
const fmt=(n,d=3)=>Number(n.toFixed(d)).toString().replace('.',',')
const sum=a=>a.reduce((x,y)=>x+y,0)
const out=console.log
const table=(cols,rows)=>{
 out('| '+cols.join(' | ')+' |');out('|'+cols.map(()=>'---').join('|')+'|')
 for(const row of rows)out('| '+row.map(v=>String(v).replaceAll('|','&#124;').replaceAll('\n',' ')).join(' | ')+' |')
 out('')
}
const map=new SourceMap(json('post.map')),lines=json('post.lines')
const rank=new Map()
function tally(f,micros,mode){
 let file=f.url,line=f.lineNumber+1,col=f.columnNumber+1
 if(!file||!line||!micros||file.startsWith('chrome-')||file.startsWith('data:'))return
 if(file==='kalendars/calendar.mjs'){
  const e=map.findEntry(line-1,col-1),src=lines.findLast(x=>x[0]<=e.originalLine)
  if(src){file=src[1];line=e.originalLine-src[0]+1;col=e.originalColumn+1}
 }
 const loc=file+':'+line+':'+col,key=loc+' '+f.functionName
 if(!rank.has(key))rank.set(key,{loc,fn:f.functionName||'(anonīma)',ms:0,modes:{}})
 const r=rank.get(key)
 r.ms+=micros/1000
 r.modes[mode]=(r.modes[mode]||0)+micros/1000
}
out('# RG B9 · CPU un periodiskie izsaukumi\n')
out('D kalendārs, navigācija un abu būvju minimizētie režīmi mērīti Chrome logā. Pārējie režīmi mērīti Chrome bez loga. D hover ar 6 paslēptiem paraugiem izslēgts un pilnībā atkārtots. Atšķirīgo logu un GPU apstākļu dēļ šo tabulu nevar izmantot ātruma attiecības noteikšanai. Abos gadījumos pārbaudīta dokumenta redzamība. Kalendāra datos ir 56 testa darbinieki. Audio ir lokāls MP3 cilpā ar ieslēgtu apstrādi un apklusinātu pārlūka izeju.\n')
out('CPU ir daļa no viena loģiskā kodola procentos. Kopā ietver vienus un tos pašus Chrome procesus intervāla sākumā un beigās. Īslaicīgi procesi var iztrūkt. GPU kolonna ir grafikas procesa CPU laiks. Galvenā pavediena aizņemtība no TaskDuration pārklājas ar renderer un ietver gaidīšanu. Stilu, izkārtojumu, garo uzdevumu, FFT un RAF skaitļi ir izsaukumi visā logā. FFT ietver arī viļņa formas nolasīšanu. Galvenā dokumenta taimeru instrumentācija un CDP paraugi paši nedaudz noslogo sistēmu.\n')
const phases=['calendar','minimized','navigation','hover','game','game-active','after','radio-off','radio-on','radio-minimized']
const sets={D:[...rows('steady').filter(r=>r.name!=='hover'),...rows('steadyD')],B9:['steadyV','steadyM','steadyF','steadyR'].flatMap(rows)}
for(const [version,list]of Object.entries(sets)){
 list.sort((a,b)=>phases.indexOf(a.name)-phases.indexOf(b.name))
 assert.deepEqual(list.map(r=>r.name),phases.filter(m=>m!=='game'))
 out('## '+version+'\n')
 table(['Režīms','Sek.','Kopā %','Renderer %','GPU %','Main %','Stili','Layout','≥50 ms','FFT','RAF','JS min–max MiB'],list.map(r=>{
  assert.ok(r.dt>=300&&r.errors.length===0&&r.samples.every(s=>s.state[0]===r.name.includes('minimized')))
  if(r.name.startsWith('radio'))assert.ok(r.audio&&!r.audio[1])
  const heap=r.samples.map(s=>s.heap/1048576)
  return [r.name,fmt(r.dt,1),fmt(sum(Object.values(r.processes))),fmt(r.processes.renderer),fmt(r.processes.GPU||0),fmt(r.main),r.style,r.layout,r.long,r.activity.fft,sum(Object.entries(r.ticks).filter(([k])=>k.startsWith('requestAnimationFrame')).map(([,v])=>v[0])),fmt(Math.min(...heap),1)+'–'+fmt(Math.max(...heap),1)]
 }))
 out('Audio buferu izveides skaitītājs ir kumulatīvs un aptver tikai JS createBuffer. '+list.filter(r=>r.name.startsWith('radio')).map(r=>r.name+' · '+r.activity.pcmCreated+' buferi, '+r.activity.pcmBytes+' baiti, '+r.activity.stalls+' waiting').join('. ')+'.\n')
}
out('Abās būvēs ir atvērts līmenis ar vilkšanas mēģinājumiem ik pēc 20 sekundēm. Navigācija maina datumu ik pēc 850 ms, hover šķērso kartītes malu ik pēc 110 ms. Atmiņas amplitūda ietver neiztīrītus objektus.\n')
out('## 30 lielākās B9 JavaScript izmaksas\n')
out('Atsevišķi V8 profili, 500 µs pieprasītais intervāls. Aplēsts funkcijas pašas laiks pēc paraugiem bez izsauktajām funkcijām. Apkopo redzamos režīmus ar vienādu ilgumu, izlaiž pārlūka iekšējās rindas un ierakstus bez faila. CPU profila laiki nav CPU procenti. Tie neaptver dzimto dekodētāju, GPU, OS un citu procesu darbu. Kalendāra modulim lietota būves avotu karte, citiem norādīta adrese mērītajā būvē.\n')
const profileModes=rows('prof')
assert.equal(profileModes.length,7)
for(const r of profileModes){
 const p=json('prof-'+r.name+'.cpuprofile'),frames=new Map(p.nodes.map(n=>[n.id,n.callFrame]))
 for(let i=1;i<p.samples.length;i++)tally(frames.get(p.samples[i-1]),p.timeDeltas[i],r.name)
}
out(profileModes.map(r=>r.name+' '+fmt(r.dt,1)+' s').join(' · ')+'\n')
const top=[...rank.values()].sort((a,b)=>b.ms-a.ms).slice(0,30)
assert.equal(top.length,30)
table(['Funkcija','Avots','ms','Lielākais režīms'],top.map(r=>[r.fn,r.loc,fmt(r.ms),Object.entries(r.modes).sort((a,b)=>b[1]-a[1])[0][0]]))
out('## Periodiskie avoti B9\n')
out('Pieci lielākie pēc kopējā laika katrā režīmā. Visi instrumentētie izsaukumi ir JSONL laukā ticks. Anonīmās funkcijas ar vienādu sākumu un intervālu var tikt apvienotas. Šeit ir izsaukumi, ne fiziskās procesora pamošanās.\n')
table(['Režīms','Izsaukums un intervāls','Reizes','Kopējais ms'],sets.B9.flatMap(r=>Object.entries(r.ticks).sort((a,b)=>b[1][1]-a[1][1]).slice(0,5).map(([k,[n,t]])=>[r.name,k,n,fmt(t,1)])))
