import fs from 'node:fs'
import assert from 'node:assert/strict'
import path from 'node:path'
const dir=process.argv[2]||'../b9'
const read=f=>fs.readFileSync(path.join(dir,f),'utf8').trim()
const lines=f=>read(f).split('\n').map(l=>JSON.parse(l))
const mid=v=>{const x=v.toSorted((a,b)=>a-b);return (x[Math.floor((x.length-1)/2)]+x[Math.floor(x.length/2)])/2}
const q=(v,p)=>v.toSorted((a,b)=>a-b)[Math.ceil(p*v.length)-1]
const fmt=x=>x==null?'—':Number(x.toFixed(3)).toString().replace('.',',')
const out=console.log
function table(cols,rows){out('| '+cols.join(' | ')+' |');out('|'+cols.map(()=>'---').join('|')+'|');for(let row of rows)out('| '+row.join(' | ')+' |');out('')}
let seed=47807
function interval(a,b){
 assert.equal(a.length,b.length)
 const delta=mid(b)-mid(a),boot=[]
 for(let i=0;i<10000;i++){
  const idx=Array.from(a,()=>Math.floor((seed=(seed*16807)%2147483647)/2147483647*a.length))
  boot.push(mid(idx.map(j=>b[j]))-mid(idx.map(j=>a[j])))
 }
 const lo=q(boot,.025),hi=q(boot,.975)
 return fmt(delta)+' ['+fmt(lo)+' … '+fmt(hi)+']'
}
const num=(v,k)=>v.toSorted((x,y)=>x.i-y.i).map(r=>r[k])
if(process.argv[3]==='previous'){
 const data=lines('cd1.jsonl').filter(x=>x.mode==='cold')
 const v=id=>num(data.filter(x=>x.id===id),'interactive')
 out('C → D, gatavs vadībai ms',mid(v('C')),mid(v('D')),interval(v('C'),v('D')))
 const c=v('C'),d=v('D'),effect=Math.abs(mid(d)-mid(c))
 assert.equal(c.length,20)
 let hits=0
 for(let mask=0;mask<2**20;mask++){
  const a=[],b=[]
  for(let i=0;i<20;i++){a.push(mask&(1<<i)?d[i]:c[i]);b.push(mask&(1<<i)?c[i]:d[i])}
  if(Math.abs(mid(b)-mid(a))>=effect-1e-7)hits++
 }
 out('Two-sided paired permutation, |difference of medians|',hits,2**20,hits/2**20)
 process.exit()
}
out('# RG Engine B9 · mērījumu protokols\n')
out('A ir 569fc0c3, D ir 95b69d23, F ir gala B9. 1440 × 900. Katrā CPU režīmā katrai iekļautajai būvei 20 pāru. Vērtības ir mediāna / p95. Labā kolonna rāda B9 mīnus A mediānu starpību ar 95 % intervālu. Pāru atkārtotā atlase izmanto testa kārtas numuru, 10 000 atkārtojumu, fiksētu sēklu un procentiļu metodi. Intervāls, kas ietver nulli, neapstiprina izmaiņu virzienu. Atsevišķās metrikas nav neatkarīgas.\n')
const fields={cards:'Kartītes DOM, ms',visible:'Redzams, ms',interactive:'Gatavs vadībai, ms',main:'Galvenais pavediens, ms',observed:'Mērījuma logs, ms',heap:'JS pēc GC, MiB',rss:'RSS summa, MiB¹',nodes:'DOM mezgli',listeners:'Klausītāji',style:'Stilu pārrēķini',styleMs:'Stili, ms',layouts:'Izkārtojumi',layoutMs:'Izkārtojums, ms',paintMs:'Paint, ms',long:'Garo uzdevumu skaits',maxTask:'Garākais ≥50 ms²',nav:'Datuma maiņa, ms',hover:'Peles kustība, %',idle:'Redzams, %',background:'Fonā, %',heapGrowth:'JS izmaiņa pēc 8 navigācijām, MiB',nodeGrowth:'Mezglu izmaiņa',listenerGrowth:'Klausītāju izmaiņa'}
let full=false
for(const rate of [1,4]){
 const rows=lines('series'+rate+'.jsonl')
 full ||= rows.some(r=>"nav" in r)
 assert.equal(new Set(rows.map(r=>r.version)).size,1)
 out('Chrome '+rows[0].version+'\n')
 const ids=rows.some(r=>r.id==='D')?['A','D','F']:['A','F']
 for(const mode of ['cold','warm']){
  const groups=ids.map(id=>rows.filter(r=>r.id===id&&r.mode===mode))
  for(const g of groups){assert.equal(g.length,20);assert.equal(new Set(g.map(r=>r.i)).size,20);assert.ok(g.every(r=>r.count===7&&r.rate===rate))}
  for(const g of groups)assert.deepEqual(num(g,'i'),num(groups[0],'i'))
  out('## '+rate+'× · '+(mode==='cold'?'pirmā atvēršana':'atkārtota atvēršana')+'\n')
  const entries=[]
  for(const [k,name]of Object.entries(fields)){
   if(!(k in groups[0][0]))continue
   const values=groups.map(g=>num(g,k))
   entries.push([name,...values.map(v=>fmt(mid(v))+' / '+fmt(q(v,.95))),interval(values[0],values.at(-1))])
  }
  table(['Metrika',...ids,'B9 − A [95 %]'],entries)
  if(ids.includes('D')){
   const v=groups.map(g=>num(g,'interactive'))
   out('Gatavs vadībai, ms. D − A '+interval(v[0],v[1])+'. B9 − D '+interval(v[1],v[2])+'.\n')
  }
  out(groups.map((g,i)=>ids[i]+' ar ≥50 ms uzdevumu '+g.filter(r=>r.long).length+'/20, maksimums '+Math.max(...g.map(x=>x.maxTask))+' ms').join('. ')+'.\n')
 }
 out('Atkārtota atvēršana mīnus pirmā, vadības gatavība ms. Negatīva vērtība nozīmē ātrāku atkārtotu atvēršanu.\n')
 table(['Būve','Δ [95 %]'],ids.map(id=>{
  const sample=mode=>num(rows.filter(r=>r.mode===mode&&r.id===id),'interactive')
  return [id,interval(sample('cold'),sample('warm'))]
 }))
}
out('¹ RSS nav unikālā atmiņa. ² Nulle nozīmē, ka Long Tasks API šajā logā neziņoja par garu uzdevumu. Nav izmērīts īsāko uzdevumu maksimums. Katrai kārtai ir tīrs konteksts vienā un tajā pašā Chrome procesā katrai būvei. Aukstais starts nav datora restartēšana. Siltajā startā ir jauna lapa ar esošu SW, HTTP un datu kešu. Servera aizture ir imitēta. Galvenā pavediena aizņemtības laiku (TaskDuration) un Paint iegūst no CDP, izmantojot vienādu izsekošanu. Pirmais redzamais kadrs ir aizsega izzušanas sākums, vadība prasa atsegtu kalendāru ar klikšķināmu datumu.\n')

if(full)out('Navigācija mērīta līdz nomainītam dežūru modelim un nākamajam kadram. Īsie fona logi izmanto cilnes redzamības imitāciju, ja Chrome turpina uzrādīt fokusu. Ilgais tests fiksē faktisko document.hidden.')
