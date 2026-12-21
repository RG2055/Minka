import fs from 'node:fs'
import assert from 'node:assert/strict'
const rows=fs.readFileSync(process.argv[2],'utf8').trim().split('\n').map(line=>JSON.parse(line))
const cd=rows.some(r=>r.id==='D')
const ids=cd?['C','D']:['A','B','C']
const n=Number(process.env.RUNS||20)
assert.equal(rows.length,ids.length*2*n)
const print=console.log
const pct=(x,y)=>(100*(x/y-1)).toFixed(1)+'%'
const pair=arr=>{
 assert.ok(arr.every(Number.isFinite))
 const sorted=arr.toSorted((a,b)=>a-b)
 const mid=Math.floor(sorted.length/2)
 return [sorted.length%2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2,sorted[Math.ceil(.95*sorted.length)-1]]
}
const fmt=val=>val.toFixed(2).replace(/\.00$/,'').replace('.',',')
const regular={
 cards:'Pirmā kartīte DOM, ms',visible:'Pirmais redzamais kalendārs, ms',interactive:'Gatavs vadībai, ms',
 observed:'Mērījuma logs, ms',main:'Galvenā pavediena aizņemtība, ms',
 rss:'Chrome procesu RSS summa, MiB',heap:'JS atmiņa pēc GC, MiB',nodes:'DOM mezgli',listeners:'JS notikumu klausītāji',
 style:'Stila pārrēķini',styleMs:'Stila pārrēķinu laiks, ms',layouts:'Izkārtojuma pārrēķini',layoutMs:'Izkārtojuma laiks, ms',
 paintMs:'Paint notikumu ilgums, ms',long:'Garie uzdevumi',maxTask:'Garākais uzdevums, ms'
}
const active={idle:'Dīkstāve, %',hover:'Peles kustība, %',background:'Fonā, %',navs:'Datuma maiņa, ms',heapGrowth:'JS atmiņas izmaiņa, MiB',nodeGrowth:'DOM mezglu izmaiņa',listenerGrowth:'Klausītāju izmaiņa'}
print(cd?'# B8D kalendāra mērījumi\n':'# B8 kalendāra mērījumi\n')
print(cd?'C ir sākotnējā integrācija 0d5a7ba1. D ir optimizētā integrācija. Abas bez kalendāra iframe.\n':'A ir sākotnējā iframe versija 569fc0c3. B ir optimizētā iframe versija uz 685c7258 pamata. C ir integrētais ES modulis. B un C abās iekļauti vienādi tastatūras un nakts paneļa labojumi.\n')
print('Chrome '+rows[0].version+' ar '+rows[0].rate+'× CPU palēninājumu, 1440 × 900. Katrai versijai '+n+' neatkarīgi pāri. Katrā šūnā norādīta mediāna un p95. Izmaiņas aprēķinātas no mediānām.\n')
for(const mode of ['cold','warm']){
 print(mode==='cold'?'## Pirmā atvēršana\n':'## Atkārtota atvēršana un darbība\n')
 const sets=ids.map(id=>rows.filter(r=>r.id===id&&r.mode===mode))
 for(const [j,g] of sets.entries()){
  assert.equal(g.length,n)
  assert.equal(new Set(g.map(r=>r.i)).size,n)
  for(const r of g){
   assert(r.rate===rows[0].rate && (cd?[1,4].includes(r.rate):r.rate===4) && r.count===7 && r.module===(cd||j===2) && r.version===rows[0].version)
   assert(r.main>=0 && r.paintMs>0 && r.layoutMs>=0 && r.initial<0.1)
   assert(r.cards<=r.visible && r.visible<=r.interactive)
   if(mode==='warm')assert(r.sw && r.navs.length===12)
  }
 }
 print(cd?'| Rādītājs | C | D | D pret C |\n|---|---:|---:|---:|':'| Rādītājs | A | B | C | C pret A | C pret B |\n|---|---:|---:|---:|---:|---:|')
 for(const [key,name] of Object.entries(mode==='warm'?{...regular,...active}:regular)){
  const vals=sets.map(s=>pair(s.flatMap(x=>x[key])))
  const rel=vals.slice(0,-1).map(([v])=>v>0&&!key.endsWith('Growth')?pct(vals.at(-1)[0],v).replace('.',','):'–')
  print('| '+[name,...vals.map(v=>v.map(fmt).join(' / ')),...rel].join(' | ')+' |')
 }
 print('')
}
print('## Kā lasīt rezultātus\n')
print('- Secība mainās pa kārtām. Katrs pāris sākas tukšā Chrome profilā ar lokālu serveri, sintētisku grafiku un izlaistu ievadfilmu. Atkārtotajam startam atvērta jauna cilne tajā pašā profilā ar aktīvu servisa darbinieku. Pārlūka procesa palaišana un publiskā interneta aizture nav iekļauta.')
print('- Laiku skaita no navigācijas sākuma. Redzamība ir pirmais animācijas kadrs ar kartīti un daļēji caurspīdīgu vai paslēptu ielādes slāni. Gatavību nosaka aizvērts ielādes slānis un aktīvs datuma elements. Atsevišķi pārbaudīta reāla datuma nomaiņa.')
print('- Starts novērots vismaz 2,6 s. Galvenā pavediena aizņemtību raksturo CDP TaskDuration. Tajā iekļautas arī mākslīgā palēninājuma pauzes. Paint ir CDP trasē redzamo Paint notikumu summārais laiks. Tie nav GPU vai operētājsistēmas kopējā CPU mērījumi.')
print('- RSS ir visu konkrētā Chrome procesu rezidentās atmiņas summa. Koplietotā atmiņa var ieskaitīties vairākas reizes. JS kaudze, DOM un klausītāji nolasīti pēc piespiedu atkritumu savākšanas.')
print('- Atkārtotā starta beigās mērīta galvenā pavediena aizņemtība 800 ms dīkstāvē, 12 kursora kustībās ar 55 ms intervālu un 900 ms fonā. '+rows.filter(r=>r.mode==='warm'&&!r.hiddenNative).length+' no '+ids.length*n+' fona pārbaudēm izmantoja simulētu visibilitychange, jo Chrome testa cilne palika redzama.')
print('- Katrai versijai '+12*n+' datumu maiņas. Laiks līdz atjaunotam izvēlētās dienas modelim un nākamajam animācijas kadram. Atmiņas izmaiņas mērītas starp ceturto un divpadsmito maiņu, abos gadījumos atgriežoties tajā pašā datumā. Šis ir īss noplūdes indikators. Ilgstošu atmiņas noplūdi tas nevar izslēgt.')
print('- p95 ir augošā secībā sakārtotās izlases vērtība pozīcijā ceil(0,95 × n). Ierobežotais izlases lielums ir īpaši svarīgs p95 interpretācijai.')
