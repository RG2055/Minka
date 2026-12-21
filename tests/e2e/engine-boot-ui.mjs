import {lab} from './engine-lab.mjs'
import assert from 'node:assert/strict'
const a = await lab()
const tag = process.env.TAG || 'boot'
try {
  const {p,frame,start,errors} = await a.open(1)
  p.setDefaultTimeout(5000)
  const launches = []
  p.on('request', r=>{
    if (new URL(r.url()).pathname === '/kalendars/index.html') launches.push(r.url())
  })
  for (const mode of ['cold','warm']) {
    await start()
    const f = frame()
    await p.waitForFunction(()=>document.getElementById('mk-app-loader').style.display==='none')
    await p.waitForTimeout(1400)
    const panel=f.locator('.mk-cl-panel')
    const controls=await panel.locator('*').count()
    console.log(mode, 'controls before open',controls)
    if (!process.env.REFERENCE) assert.equal(controls,0)
    await p.screenshot({path:tag+'-'+mode+'.png'})
    for (let i=0;i<2;i++) {
      await f.locator('.mk-cl-more').first().click()
      await panel.waitFor({state:'visible'})
      assert.equal(await panel.locator('.mk-cl-sheet').count(),1)
      await panel.locator('[data-tab="layout"]').click()
      await panel.locator('.mk-cl-own-btn').click()
      await panel.locator('.mk-cl-own:not([hidden])').waitFor({state:'visible'})
      if (!i && mode==='warm') {
        await p.waitForTimeout(600)
        await p.screenshot({path:tag+'-settings.png'})
      }
      await panel.locator('.mk-cl-cancel').click()
      await panel.waitFor({state:'hidden'})
      assert.equal(await panel.locator('[data-candy-hints]').count(),1)
    }
    assert.equal(await f.locator('#grafiks-list .card').count(),7)
  }
  assert.equal(launches.length,2)
  await p.evaluate(()=>{
    sessionStorage.removeItem('minka_api_token_v1')
    localStorage.removeItem('minka_api_token_v1')
  })
  await p.goto(a.origin+'/?gate=1')
  await p.locator('#minka-pw').waitFor({state:'visible'})
  assert.equal(launches.length,2)
  assert.deepEqual(errors,[])
  console.log('single navigation, repeat menu, custom preview, cancel and locked start OK')
} finally { await a.close() }
