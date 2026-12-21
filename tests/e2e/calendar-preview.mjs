// Local, isolated preview of the built PWA. No live credentials or stats.
import {fixture,now} from './engine-lab.mjs'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const root=fs.realpathSync(process.env.SITE||'module-dist')
const port=Number(process.env.PORT||8096)
const address='127.0.0.1'
const origin='http://'+address+':'+port
const mimes={html:'text/html',woff2:'font/woff2',woff:'font/woff',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',png:'image/png',svg:'image/svg+xml',webp:'image/webp',jpg:'image/jpeg',jpeg:'image/jpeg',webm:'video/webm',mp4:'video/mp4',wasm:'application/wasm',gif:'image/gif',mp3:'audio/mpeg',aac:'audio/aac',avif:'image/avif'}
const example=`(()=>{
  try { delete Navigator.prototype.serviceWorker } catch {}
  const D=Date, offset=${now}-D.now()
  window.Date=new Proxy(D,{
    get:(t,k)=>k==='now'?()=>t.now()+offset:t[k],
    construct:(t,a,n)=>Reflect.construct(t,a.length?a:[t.now()+offset],n),
    apply:()=>new D(D.now()+offset).toString()
  })
  ;${fixture}
})()`
const server=http.createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self' data: blob:; connect-src 'self' blob: data:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; frame-src 'self'; frame-ancestors 'self'; form-action 'none'; base-uri 'self'")
 try{
  if(req.headers.host!==address+':'+port||req.method!=='GET')throw 0
  const u=new URL(req.url,origin)
  if(u.origin!==origin)throw 0
  const k=decodeURIComponent(u.pathname).replace(/\/$/,'/index.html')
  if(k==='/test-fixture.js'){
    res.setHeader('Content-Type','text/javascript')
    return res.end(example)
  }
  if(k.includes('/.')||k.includes('..')||k==='/sw.js')throw 0
  const file=fs.realpathSync(root+k),type=mimes[path.extname(file).slice(1)]
  if(!file.startsWith(root+'/')||!type||!fs.statSync(file).isFile())throw 0
  res.setHeader('Content-Type',type)
  if(['/index.html','/mobile.html','/kalendars/index.html'].includes(k)){
   return res.end(fs.readFileSync(file,'utf8').replace('<head>','<head><script src="/test-fixture.js"></script>'))
  }
  fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
 }catch{res.writeHead(404).end()}
})
server.listen(port,address,()=>console.log('RG synthetic preview '+origin+'/'))
