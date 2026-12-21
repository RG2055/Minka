// Native ShadowRoot isolates selectors, ids, custom properties set on html
// and calendar UI events. The application document alone owns page lifecycle.
const host = globalThis
const instances = new WeakMap()
const yieldTask = () => host.scheduler?.yield ? host.scheduler.yield() : new Promise(resolve=>host.setTimeout(resolve,0))
export function mount(options) {
  const {node}=options
  if(!instances.has(node))instances.set(node,initializeCalendar(options))
  return instances.get(node)
}
async function initializeCalendar(options) {
  const {node, url, commands, notify, connect} = options
  const root=node.attachShadow({mode:'open'})
  const doc=host.document
  const html=doc.createElement('html'), head=doc.createElement('head'), body=doc.createElement('body')
  html.lang='lv'
  html.dataset.rgRoot=''
  html.style.cssText='width:100%;height:100%;font-family:initial'
  body.className='ai-collapsed'
  html.append(head,body)
  const life = new EventTarget()
  const native = ['createElement','createElementNS','createTextNode','createComment','createDocumentFragment','createRange','createTreeWalker','importNode','execCommand','getSelection','hasFocus','exitFullscreen','startViewTransition','createEvent']
  for (const key of native) if(doc[key]) root[key]=doc[key].bind(doc)
  Object.assign(root,{documentElement:html,head,body,location:url,fonts:doc.fonts,readyState:'loading',
    getElementsByClassName:html.getElementsByClassName.bind(html),
    getElementsByTagName:html.getElementsByTagName.bind(html)})
  Object.defineProperties(root,{
    baseURI:{value:url.href},hidden:{get:()=>doc.hidden},visibilityState:{get:()=>doc.visibilityState},
    defaultView:{get:()=>api}
  })
  for (const name of ['visibilitychange','selectionchange','fullscreenchange']) {
    doc.addEventListener(name,()=>root.dispatchEvent(new Event(name)))
  }
  const listeners = new Set(['resize','load','DOMContentLoaded'])
  const localEvents=/^(?:click|dblclick|mouse\w+|pointer\w+|key\w+|touch\w+|contextmenu|input|change|focusin|focusout|wheel)$/
  function target(name){
    if (name==='calendar-command') return commands
    if (listeners.has(name)) return life
    return localEvents.test(name)?root:host
  }
  const original = Object.create(null)
  const methods=new Set(['fetch','getComputedStyle','requestAnimationFrame','cancelAnimationFrame','setTimeout','clearTimeout','setInterval','clearInterval','requestIdleCallback','cancelIdleCallback','getSelection','scrollTo','scrollBy','open','matchMedia','alert','confirm','prompt','focus','queueMicrotask','atob','btoa','reportError','createImageBitmap'])
  const api = new Proxy(original,{
    get(obj,key){
      if (key in obj) return obj[key]
      const value=host[key]
      if (methods.has(key) && typeof value==='function') return obj[key]=value.bind(host)
      return value
    }
  })
  const assets=__ASSETS__
  let width=0, height=0
  const scales={}
  function measure(){
    const b=node.getBoundingClientRect()
    const zoom=node.currentCSSZoom || Number(getComputedStyle(node).zoom) || 1
    const w=b.width/zoom,h=b.height/zoom
    if(!w||!h)return false
    const changed=w!==scales.w || h!==scales.h || zoom!==scales.x
    Object.assign(scales,{left:b.left,top:b.top,x:zoom,y:zoom,w,h})
    if(changed){
      width=Math.round(w); height=Math.round(h)
      html.style.setProperty('--cal-vh',h/100+'px')
      html.style.setProperty('--cal-vw',w/100+'px')
    }
    return changed
  }
  // Measure the shell before inserting the entire style tree.
  measure()
  head.innerHTML=__HEAD__
  body.innerHTML=__BODY__
  root.append(html)
  await yieldTask()
  const resize=new ResizeObserver(()=>{
    if(measure())life.dispatchEvent(new Event('resize'))
  })
  resize.observe(node)
  // Share periodic visual maintenance. Hidden documents need no polling.
  const groups=new Map()
  function resume(group,period){
    if(doc.hidden || group.timer)return
    group.timer=host.setInterval(()=>{
      for(const fn of group.jobs)try{fn()}catch(error){host.reportError(error)}
    },period)
  }
  function visibleEvery(fn,period){
    let group=groups.get(period)
    if(!group)groups.set(period,group={jobs:new Set(),timer:0})
    group.jobs.add(fn)
    resume(group,period)
  }
  root.addEventListener('visibilitychange',()=>{
    for(const [period,group] of groups){
      if(doc.hidden){host.clearInterval(group.timer);group.timer=0}
      else resume(group,period)
    }
  })
  Object.assign(original,{visibleEvery,document:root,location:url,window:api,self:api,
    matchMedia(query){
      if(query==='(min-width: 1800px) and (min-height: 880px)')return {matches:width>=1800 && height>=880}
      return host.matchMedia(query)
    },
    sendToHost:notify,send:host.RGCalendar.send,
    addEventListener:(type,...args)=>target(type).addEventListener(type,...args),
    removeEventListener:(type,...args)=>target(type).removeEventListener(type,...args),
    dispatchEvent:e=>target(e.type).dispatchEvent(e),
    pointerX:x=>(x-scales.left)/scales.x,
    pointerY:y=>(y-scales.top)/scales.y,
    rect(el){
      const b=el.getBoundingClientRect()
      // Range has no getRootNode. Its text bounds use the same outer CSS
      // zoom as element bounds. Failing to undo it shrinks names on 4K.
      const owner=el.commonAncestorContainer || el
      if (owner===node || owner.getRootNode?.()!==root) return b
      return new DOMRect((b.left-scales.left)/scales.x,(b.top-scales.top)/scales.y,b.width/scales.x,b.height/scales.y)
    }
  })
  Object.defineProperties(original,{innerWidth:{get:()=>width},innerHeight:{get:()=>height},
    devicePixelRatio:{get:()=>host.devicePixelRatio*scales.x}})
  const at=root.elementFromPoint.bind(root)
  root.elementFromPoint=(x,y)=>at(scales.left+x*scales.x,scales.top+y*scales.y)
  connect(api)
  // Link elements can be inserted before their rel changes (night styles).
  // Resolve only calendar URLs, without patching Element or the shell.
  const linkHref=Object.getOwnPropertyDescriptor(HTMLLinkElement.prototype,'href')
  root.createElement=(name,opts)=>{
    const el=doc.createElement(name,opts)
    if(el instanceof HTMLLinkElement)Object.defineProperty(el,'href',{
      get:linkHref.get,
      set(value){
        const path=new URL(value,url)
        linkHref.set.call(this,path.origin===url.origin && assets[path.pathname] || path.href)
      }
    })
    return el
  }
  // Native showModal makes the *whole PWA* inert. Keep these dialogs in
  // the schedule's stacking context so the player and dock remain usable.
  const panels=[]
  original.openLocalDialog=dialog=>{
    if(!['stats-modal','worker-modal','full-list-modal','mcal-overlay','tk-panel'].includes(dialog.id))return dialog.showModal()
    if(dialog.open)return
    const focused=root.activeElement
    const muted=[]
    for(let el=dialog;el && el!==body;el=el.parentElement){
      for(const peer of el.parentElement.children){
        if(peer===el || peer.inert || /^(STYLE|LINK|SCRIPT|TEMPLATE)$/.test(peer.tagName))continue
        peer.inert=true
        muted.push(peer)
      }
    }
    const resume=dialog.inert
    dialog.inert=false
    panels.push(dialog)
    dialog.setAttribute('aria-modal','true')
    if(!dialog.hasAttribute('closedby'))dialog.setAttribute('closedby','closerequest')
    dialog.addEventListener('close',()=>{
      panels.splice(panels.indexOf(dialog),1)
      dialog.inert=resume
      for(const peer of muted)peer.inert=false
      if(focused?.isConnected && !root.activeElement)focused.focus({preventScroll:true})
    },{once:true})
    dialog.show()
  }
  root.addEventListener('keydown',e=>{
    const dlg=panels.at(-1)
    if(!dlg?.open || e.key!=='Tab')return
    const tabs=[...dlg.querySelectorAll('button,a[href],input,select,textarea,[tabindex]')].filter(el=>el.tabIndex>=0 && !el.disabled && el.getClientRects().length)
    const first=tabs[0],last=tabs.at(-1)
    if(root.activeElement===(e.shiftKey?first:last)){
      e.preventDefault()
      ;(e.shiftKey?last:first)?.focus()
    }
  })
  const installs=new Map()
  for(const node of [head,body]){
    const insert=node.appendChild.bind(node)
    node.appendChild=function(child){
    if (child.tagName==='SCRIPT' && child.src) {
      const path=new URL(child.src)
      if(path.origin===url.origin && path.pathname.startsWith('/kalendars/js/')){
        const src=assets[path.pathname]
        if(!src){console.error('Unmapped calendar feature',path.pathname);child.dispatchEvent(new Event('error'));return child}
        if(!installs.has(src))installs.set(src,import(src).then(m=>m.install(api,root,url)))
        installs.get(src).then(()=>child.dispatchEvent(new Event('load')),e=>{
          installs.delete(src)
          console.error(e)
          child.dispatchEvent(new Event('error'))
        })
        return child
      }
    }
    return insert(child)
    }
  }
  const syncMotion=()=>{html.dataset.motion=host.MinkaMotion.level()}
  if(host.MinkaMotion){syncMotion();host.MinkaMotion.onChange(syncMotion)}
  // Reading document.fonts.ready lays the page out. The scripts that ask for it while they start get it right after,
  // so that layout is not added to the longest task of the launch.
  let started=false
  const early=new Promise(resolve=>host.setTimeout(resolve,0)).then(()=>doc.fonts.ready)
  Object.defineProperty(original,'fontsReady',{get:()=>started?doc.fonts.ready:early})
  initialize(api,root,url)
  started=true
  if(host.MinkaDither?.mode() && host.MinkaDither.mode()!=='off')host.MinkaDither._apply(host.MinkaDither.mode())
  await yieldTask()
  root.readyState='interactive'
  root.dispatchEvent(new Event('readystatechange'))
  root.dispatchEvent(new Event('DOMContentLoaded'))
  life.dispatchEvent(new Event('DOMContentLoaded'))
  root.readyState='complete'
  life.dispatchEvent(new Event('load'))
  return api
}
