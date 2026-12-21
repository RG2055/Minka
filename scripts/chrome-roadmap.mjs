// Read-only. Only public feature fields go to stdout. No dependency or production updates.
import {readFile} from 'node:fs/promises'
import path from 'node:path'
const dir=process.argv[2]
async function read(endpoint,file){
 let text
 if(dir) text=await readFile(path.join(dir,file+'.json'),'utf8')
 else{
  const res=await fetch('https://chromestatus.com/api/v0/'+endpoint,{signal:AbortSignal.timeout(30000)})
  if(!res.ok)throw Error('ChromeStatus HTTP '+res.status)
  text=await res.text()
 }
 return JSON.parse(text.replace(/^\)\]\}'\s*/,''))
}
const channels=await read('channels','chrome-channels')
const features=new Map()
for(let start=0;;){
 const data=await read('features?num=1000&start='+start,start?'features-'+start:'chrome-features')
 if(!Array.isArray(data.features))throw Error('ChromeStatus schema changed')
 if(!data.features.length)break
 const count=features.size
 for(const x of data.features)features.set(x.id,x)
 if(features.size===count)throw Error('ChromeStatus pagination failed')
 start+=data.features.length
 if(start>=data.total_count||(!data.total_count&&data.features.length<1000))break
}
const channel=Object.fromEntries(Object.entries(channels).map(([k,v])=>[k,v.version]))
const watch=/iframe|subframe|unload|AudioWorklet|AudioContext|web app|install|service.?worker|notification|geolocation|navigator|css |svg |gpu|webgl|wasm|webassembly|picture.in.picture|media session|canvas|scheduler|popover|sharedworker|view transition|url host|xml mime|webrtc|deprecated|deprecate|remov(al|e)/i
const entries=[]
for(const x of features.values()){
 const c=x.browsers?.chrome
 if(!c)continue
 if(c.desktop>=channel.stable || watch.test(x.name)){
  entries.push({name:x.name,id:x.id,desktop:c.desktop??null,status:c.status?.text,trial:!!c.origintrial,flag:x.flag_name||undefined,link:'https://chromestatus.com/feature/'+x.id})
 }
}
console.log(JSON.stringify({channel,scanned:features.size,entries},null,2))
