// Playwright normally forces tab focus. For an OS minimize measurement attach
// without emulation to a disposable, loopback-only browser we launch ourselves.
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {chromium} from 'playwright'
export async function nativeChrome(args){
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'rg-calendar-idle-'))
 const child=spawn(process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',[
  ...args,'--no-first-run','--no-default-browser-check','--disable-sync','--disable-extensions',
  '--user-data-dir='+tmp,'--remote-debugging-address=127.0.0.1','--remote-debugging-port=0',
  '--window-size=1440,900','about:blank'
 ],{stdio:'ignore'})
 let failed
 child.on('error',err=>{failed=err})
 const exit=new Promise(resolve=>child.once('close',resolve))
 async function close(){
  if(!failed && child.exitCode===null)child.kill('SIGTERM')
  await exit
  await fs.rm(tmp,{recursive:true,force:true,maxRetries:3})
 }
 try{
  for(let i=0;i<120&&!failed&&child.exitCode===null;i++){
   const file=await fs.readFile(path.join(tmp,'DevToolsActivePort'),'utf8').catch(()=>'')
   const [port,endpoint]=file.trim().split('\n')
   if(endpoint?.startsWith('/devtools/browser/')&&/^\d+$/.test(port)){
    const browser=await chromium.connectOverCDP('ws://127.0.0.1:'+port+endpoint,{noDefaults:true})
    return {browser,close}
   }
   await wait(100)
  }
  throw failed||Error('No local test Chrome')
 }catch(error){await close();throw error}
}
