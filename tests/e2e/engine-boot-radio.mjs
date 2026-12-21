import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'

const a=await lab()
try {
  for (const entry of ['offline','keyboard','profile','click']) {
    const {ctx,p,start,errors}=await a.open(1,{serviceWorkers:'allow'})
    p.setDefaultTimeout(6500)
    await start()
    await p.waitForFunction(()=>navigator.serviceWorker?.controller && document.getElementById('mk-app-loader').style.display==='none')
    if (entry==='offline') {
      // Check the resolved CacheStorage results before disconnecting.
      let cached=false
      for (let i=0;i<60 && !cached;i++) {
        await p.waitForTimeout(100)
        cached=await p.evaluate(async()=>{
          const urls=radioBatch(([url])=>url)
          return urls.length===13 && (await Promise.all(urls.map(url=>caches.match(url)))).every(r=>r?.ok)
        })
      }
      assert.ok(cached,'all stamped radio scripts in service worker cache')
      await ctx.setOffline(true)
    }
    assert.equal(await p.evaluate(()=>typeof window.play),'undefined')
    const t=Date.now()
    if (entry==='profile') {
      await p.evaluate(()=>document.dispatchEvent(new CustomEvent('media-profile-change',{detail:{session:{name:'TEST'}}})))
    } else if (entry==='keyboard') {
      await p.locator('#radioIdleBtn').focus()
    } else {
      await p.evaluate(()=>document.getElementById('radioIdleBtn').click())
    }
    await p.waitForFunction(()=>!!(window.play && window.rgStations && window.rgTheme && _radioScriptsLoaded)).catch(async err=>{
      console.log(entry,errors,await p.evaluate(()=>[typeof window.play,!!window.rgStations,!!window.rgTheme,_radioScriptsLoaded,document.body.className]))
      throw err
    })
    console.log(entry,'scripts ready, ms',Date.now()-t)
    if (entry==='keyboard' || entry==='profile') {
      assert.ok(await p.evaluate(()=>document.body.classList.contains('radio-idle')))
      await p.locator('#radioIdleBtn').click()
    }
    await p.waitForFunction(()=>!document.body.classList.contains('radio-idle') && !window.__mkRadioReveal.busy())
    for(const open of [false,true]) {
      await p.evaluate(()=>toggleRadio())
      await p.waitForFunction(open=>window.__mkRadioReveal.logicalOpen()===open && !window.__mkRadioReveal.busy(),open)
    }
    assert.ok(await p.evaluate(()=>radioBatch(([url])=>Array.from(document.scripts).filter(s=>s.src===new URL(url,location.href).href).length).every(n=>n===1)))
    assert.deepEqual(errors,[])
    console.log(entry,'open, close, reopen OK')
    await ctx.close()
  }
} finally { await a.close() }
