import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {chromium} from 'playwright'
import {precomputeFatigue} from '../../cloudflare/minka-api/src/fatigue.js'
import {fileURLToPath} from 'node:url'
const project=fileURLToPath(new URL('../..',import.meta.url))
const names=Array.from({length:56},(_,i)=>'TEST '+String(i+1).padStart(3,'0'))
const habit=Object.fromEntries(names.map(n=>[n,[4,3,2,1]]))
const skins=Object.fromEntries(names.map((n,i)=>[n,['grad:menta','img:pix-water-drops','img:cat-02','img:lv-mezs'][i%4]+';txt:255,255,255;num:233,246,255']))
const days=(start,size,n)=>Array.from({length:31},(_,i)=>({date:String(i+1).padStart(2,'0')+'.12.2026',workers:Array.from({length:n+(i%3===0?1:0)},(_,j)=>({name:names[start+(i*n+j)%size],shift:j===n?'12':'24',type:j===n?'day':'24h',startTime:'08:00',endTime:j===n?'20:00':'08:00'}))}))
const schedule={knownCarryovers:{},radiographers:{'DECEMBRIS 2026':days(0,32,4)},radiologists:{'DECEMBRIS 2026':days(32,24,2)}}
export const now=Date.parse('2026-12-21T18:08:00+02:00')
const pre=precomputeFatigue({schedule,deptDays:{},plans:{},habit,now})
export const fixture=fs.readFileSync(path.join(project,'scripts/local-audit-server.mjs'),'utf8').split('const fixture=String.raw`')[1].split(" document.addEventListener('DOMContentLoaded'")[0]
 .replace("sessionStorage.setItem('minka_api_token_v1'", "if(!q.has('gate'))sessionStorage.setItem('minka_api_token_v1'")
 .replace(/const names=.*?;/,'const names='+JSON.stringify(names)+';')
 .replace(/const schedule=.*?;/,'const schedule='+JSON.stringify(schedule)+';')
 .replace(/const skinState=.*?;\n/,'const skinState='+JSON.stringify(skins)+';\n')
 .replace('let body={};',`let body={};
 if(url.pathname==='/api/login')return Response.json({token:'local-fixture-only'});
 if(url.pathname==='/api/radio')return Response.json({ok:true,days:[]});
 if(url.pathname==='/api/news')return Response.json({ok:true,items:[{title:'RG local example',link:'https://example.org/',source:'LSM',time:'14:02'}]});
 if(url.pathname==='/api/feedback/month')return Response.json({ok:true,days:{},month:url.searchParams.get('month')});
 if(url.pathname.startsWith('/daily-image/'))return realFetch('/kalendars/assets/mood-glass-premium.webp');`)
 .replace('body={ok:true,counts:{},details:{},totals:{}}','body={ok:true,month:url.searchParams.get("month"),days:{},counts:{},details:{},totals:{}}')
 .replace('delete Navigator.prototype.serviceWorker;','')
 .replace("if(url.pathname.includes('/api/schedule'))body=schedule;",`window.calls.push(url.pathname+url.search.replace(/([?&])(?:t|ts|_)=\\d+/g,''));if(url.pathname==='/api/fatigue'){await new Promise(r=>setTimeout(r,80));body=${JSON.stringify(pre)}}else if(url.pathname.includes('/api/schedule')){await new Promise(r=>setTimeout(r,120));body=schedule;}`)
 + "window.calls=[];sessionStorage.setItem('rgFlowSeen','1');})();"
const mime={html:'text/html',woff2:'font/woff2',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',png:'image/png',svg:'image/svg+xml',webp:'image/webp',jpg:'image/jpeg',webm:'video/webm',mp4:'video/mp4',wasm:'application/wasm',mp3:'audio/mpeg',aac:'audio/aac',avif:'image/avif'}
export async function lab(){
 const root=fs.realpathSync(process.env.SITE||path.join(project,'dist'))
 const server=http.createServer((req,res)=>{
 try{
 if(req.headers.host!==server.address().address+':'+server.address().port||req.method!=='GET')throw 0
 const u=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/\/$/,'/index.html')
 if(u.includes('/.')||u.includes('..'))throw 0
 if((u==="/lab.mp3"||u==="/lab.aac")&&process.env.CLIP){res.setHeader("Content-Type",u.endsWith(".aac")?"audio/aac":"audio/mpeg");return res.end(fs.readFileSync(process.env.CLIP))}
 const f=fs.realpathSync(root+u)
 if(!f.startsWith(root+'/')||!fs.statSync(f).isFile())throw 0
 const type=path.extname(f).slice(1)
 res.setHeader('Cache-Control',type==='html'||u==='/sw.js'?'no-store':'public,max-age=3600')
 res.setHeader('Content-Type',mime[type]||'application/octet-stream')
 let body=fs.readFileSync(f)
 if(u==='/sw.js'&&server.revision)body=body.toString().replace("const CACHE = '","const CACHE = 'revision-")
 res.end(body)
 }catch{res.writeHead(404).end()}
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const origin='http://127.0.0.1:'+server.address().port
 const args=['--mute-audio','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
 if(process.env.SOFT)args.push('--disable-gpu')
 if(process.env.DETACH)args.push('--'+(process.env.DETACH==='on'?'enable':'disable')+'-blink-features=OmitSubframeDetachmentEventsOnRemoval')
 const native=process.env.RG_TEST_MINIMIZE==='1' ? await (await import('./calendar-native.mjs')).nativeChrome(args) : null
 const browser=native?.browser||await chromium.launch({channel:process.env.CHANNEL||'chrome',args})
 async function open(rate,options={},nativeTiming=false){
 const ctx=native?browser.contexts()[0]:await browser.newContext({viewport:{width:1440,height:900},timezoneId:'Europe/Riga',serviceWorkers:'block',...options})
 await ctx.addInitScript({content:`if(location.origin===${JSON.stringify(origin)}&&/^(\\/|\\/index.html|\\/kalendars\\/index.html|\\/mobile.html)$/.test(location.pathname)){${fixture}
 window.lt=[];window.ev=[];window.cls=0;
 new PerformanceObserver(l=>l.getEntries().forEach(e=>lt.push(e.duration))).observe({type:'longtask',buffered:true})
 new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(e.interactionId)ev.push([e.interactionId,e.duration])})).observe({type:'event',buffered:true,durationThreshold:16})
 new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput)cls+=e.value})).observe({type:'layout-shift',buffered:true})}`})
 const p=await ctx.newPage(),c=await ctx.newCDPSession(p),errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,120)))
 // Playwright's clock replaces performance.timeOrigin across navigations.
 // For phase measurements only, fix the fixture date and keep native timings.
 if (nativeTiming) await ctx.addInitScript(fixed=>{
   const NativeDate = Date
   window.Date = new Proxy(NativeDate,{
     apply:()=>new NativeDate(fixed).toString(),
     construct:(ctor,args,target)=>Reflect.construct(ctor,args.length?args:[fixed],target),
     get:(ctor,key)=>key==='now'?()=>fixed:ctor[key]
   })
 },now)
 else await p.clock.setFixedTime(new Date(now))
 await c.send('Performance.enable');await c.send('Network.enable');await c.send('Emulation.setCPUThrottlingRate',{rate})
 const metrics=async()=>Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
 const frame=()=>p.frames().find(f=>f.url().includes('kalendars/index'))||p.mainFrame()
 async function start(url=process.env.URL_PATH||'/'){
 const t=Date.now()
 await p.goto(origin+url,{waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=> (window.RGCalendar?.root||document.querySelector('#calIframe')?.contentDocument||document).querySelectorAll('#grafiks-list .card').length>=4,null,{timeout:15000})
 return Date.now()-t
 }
 return {ctx,p,c,errors,frame,start,metrics}
 }
 return {browser,origin,server,open,close:async()=>{try{await browser.close()}finally{server.close();await native?.close()}}}
}
