// Alternate variants in each round with independent browser contexts.
// Instrument in-page events separately from Playwright's frame-polled selector.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {lab} from './engine-lab.mjs'
const sites = JSON.parse(process.env.SITES || '{"current":"dist"}')
const labs = new Map()
const runs = Number(process.env.RUNS || 10)
const rate = Number(process.env.RATE || 1)
try {
  for (const [id, root] of Object.entries(sites)) {
    process.env.SITE = root
    labs.set(id, await lab())
  }
  for (let i=0; i<runs; i++) {
    const order = Array.from(labs)
    order.push(...order.splice(0, Math.floor(i/2)%order.length))
    if (i%2) order.reverse()
    for (const [id, a] of order) {
      const {ctx,p,c,start,frame,metrics,errors} = await a.open(rate,
        process.env.SW ? {serviceWorkers:'allow'} : {},true)
      await ctx.addInitScript(() => {
        if (!/^https?:/.test(location.protocol)) return
        const stamps = window.__times = {}
        const mark = k => { stamps[k] ??= Math.round(performance.now()) }
        document.addEventListener('readystatechange',()=>mark(document.readyState))
        document.addEventListener('minka:calendar-revealed',()=>mark('reveal'))
        if (window===top) {
          window.addEventListener('message',e=>{
            if(e.data?.type==='minka:appReady') mark('ready')
          })
          const loader = new MutationObserver(()=>{
            const node = document.getElementById('mk-app-loader')
            if (node?.style.opacity === '0') {
              mark('fade')
              loader.disconnect()
            }
          })
          loader.observe(document,{subtree:true,attributes:true,attributeFilter:['style']})
        }
        const cards = new MutationObserver(()=>{
          if (document.getElementById('grafiks-list')?.getElementsByClassName('card').length>=4) {
            mark('cards')
            cards.disconnect()
          } else if (document.getElementById('calIframe')) cards.disconnect()
        })
        cards.observe(document,{subtree:true,childList:true})
      })
      const bc = await a.browser.newBrowserCDPSession()
      for (const mode of ['cold','warm']) {
        const cpuTotal = async () => (await bc.send('SystemInfo.getProcessInfo')).processInfo.reduce((sum,p)=>sum+p.cpuTime,0)
        const cpuStart = await cpuTotal()
        const ms = await start()
        // Measure the same navigation window including radio prewarm.
        await p.waitForTimeout(Math.max(0,Number(process.env.WINDOW_MS||2100)-await p.evaluate(()=>performance.now())))
        const n = await metrics()
        // Approximate across live Chrome processes. A process exit can skew this delta.
        const procMs = Math.round(1000*((await cpuTotal())-cpuStart))
        const controlled = await p.evaluate(()=>!!navigator.serviceWorker?.controller)
        if (mode==='warm' && process.env.SW) assert.ok(controlled)
        const host = await p.evaluate(()=>({origin:performance.timeOrigin,...window.__times}))
        const cal = await frame().evaluate(()=>({origin:performance.timeOrigin,...window.__times,
          count:document.querySelectorAll('#grafiks-list .card').length,cls:window.cls}))
        const nav = Math.round(cal.origin-host.origin)
        assert.ok(cal.count>=4)
        assert.deepEqual(errors,[])
        await c.send('HeapProfiler.collectGarbage')
        const m = await metrics()
        const processes = (await bc.send('SystemInfo.getProcessInfo')).processInfo
        let rss = null
        try {
          const values = execFileSync('ps',['-o','rss=','-p',processes.map(x=>x.id).join(',')],{encoding:'utf8'})
          rss = +(values.trim().split(/\s+/).reduce((sum,x)=>sum+Number(x),0)/1024).toFixed(2)
        } catch {}
        assert.ok(cal.cards && cal.reveal && host.fade, 'Incomplete launch')
        console.log(JSON.stringify({id,i,mode,rate,ms,controlled,procMs,rss,hostParse:host.interactive,nav,parse:cal.interactive,
          cards:nav+cal.cards,reveal:nav+cal.reveal,ready:host.ready,fade:host.fade,cls:cal.cls,
          cpu:+(1000*n.TaskDuration).toFixed(2),layout:n.LayoutCount,style:n.RecalcStyleCount,
          heap:+(m.JSHeapUsedSize/1048576).toFixed(3),nodes:m.Nodes,listeners:m.JSEventListeners}))
      }
      await bc.detach()
      await ctx.close()
    }
  }
} finally {
  for (const a of labs.values()) await a.close()
}
