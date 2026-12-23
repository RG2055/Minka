import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
const {transformSync}=createRequire(new URL('../pack/compact.mjs',import.meta.url))('esbuild')
const base=path.resolve(process.env.INPUT||'dist')
const out=path.resolve(process.env.OUTPUT||'module-dist')
if(base===out || base.startsWith(out+'/') || out.startsWith(base+'/'))throw Error('Use separate output directory')
if (!process.env.FAST) {
  // Files dropped since the last build must not stay behind (a folder named by OUTPUT is left to its owner).
  if (!process.env.OUTPUT) fs.rmSync(out,{recursive:true,force:true})
  fs.cpSync(base,out,{recursive:true})
}
const read=k=>fs.readFileSync(path.join(base,k),'utf8')
const write=(k,s)=>{fs.mkdirSync(path.dirname(path.join(out,k)),{recursive:true});fs.writeFileSync(path.join(out,k),s)}
const hash=s=>createHash('sha1').update(s).digest('hex').slice(0,8)
const version=(file,s)=>{write(file,s);return file+'?v=cal.'+hash(s)}
const raw=file=>fs.readFileSync(file,'utf8')
const cal=read('kalendars/index.html')
// A percent-encoded fragment can be a local SVG paint server or <use> in a data URI.
const local=(url,dir='kalendars/')=> /^(?:[a-z]+:|\/|#|%23)/i.test(url)?url:'/'+path.posix.normalize(dir+url)
// (a long base64 run is a sound or a picture: "…X30vh+…" in it is no length)
const units=s=>s.replace(/[A-Za-z\d+/]{200,}|(\d*\.?\d+)(?:[dls])?v([wh])\b/g,(m,n,side)=>side?'calc('+n+' * var(--cal-v'+side+'))':m)
function scoped(s){
  return units(s.replace(/:root\b/g,':where(html)[data-rg-root]')
    .replace(/@media\s*(\(\s*(?:min-|max-)?(?:width|height)\b[^{}]*)\{/g,(m,c)=>/\b(?:pointer|hover|orientation|prefers-|screen)\b|,/.test(c)?m:'@container schedule '+c+'{')
  )
}
// Chromium resolves registered custom properties in the document registry.
// Keep selectors scoped, and register only the calendar's typed definitions.
// The source stylesheets are also used by the standalone fallback.
const properties=new Map()
function css(s,dir){
  s=s.replace(/@property\s+(--[\w-]+)\s*\{[^{}]*\}/g,(rule,name)=>{
    if(properties.has(name)&&properties.get(name)!==rule)throw Error('Conflicting calendar property '+name)
    properties.set(name,rule)
    return ''
  })
  return scoped(s).replace(/url\(\s*(['"]?)([^'")\s]+)\1\s*\)/g,(_,q,u)=>'url('+q+local(u,dir)+q+')')
}
const fonts=new Set(), assets={}
// a browser ignores @font-face inside a shadow root: the faces of every sheet, also one loaded later, go to the page itself
const pageFonts=sheet=>sheet.replace(/@font-face\s*\{[^}]*\}/gi,m=>{fonts.add(m);return ''})
const scripts=[],deferred=[]
const resolveJs=s=>s.replace(/(["'`(=])(?!\/)(assets|data|css|js|games|vendor)\//g,'$1/kalendars/$2/')
  .replace(/(["'`(=])\.\.\/(assets|css|js|data|vendor)\//g,'$1/$2/')
// The merged module has no individual script elements for the settings panel.
const scriptVersions={}
const text=cal.replace(/<noscript>[\s\S]*?<\/noscript>/gi,'')
.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi,(_,attrs,body)=>{
  const src=attrs.match(/\bsrc="([^"?]+)/)?.[1]
  const file=src?local(src).slice(1):null
  if(file==='kalendars/js/calendar.js'||file==='kalendars/js/card-faces.js'){
    const tag=attrs.match(/\bsrc="[^"]*?[?&]v=([\w.-]+)/)?.[1]
    if(tag)scriptVersions[path.posix.basename(file)]=tag
  }
  if(file==='js/mk-motion.js'||file==='js/dither-core.js'||file==='kalendars/js/daybook-model.js'||file==='js/image-palette.js')return ''
  let code=file?raw(file):body
  if(file==='kalendars/js/theme.js'){
    const lookup='const scriptBuild = name => {'
    if(!code.includes(lookup))throw Error('Settings version lookup changed')
    code=code.replace(lookup,lookup+' if(calendarBuildTags[name])return calendarBuildTags[name];')
  }
  if(file==='js/radio-ambience.js')code=code
    .replace(/    if \(radio && frame[\s\S]*?\n    \}/,'')
    .replace(/    if \(radio && event.source[\s\S]*?else if \(embedded/, '    if (embedded')
  ;(attrs.includes('defer')?deferred:scripts).push({file,code})
  return ''
})
.replace(/<link\b[^>]+>/gi,tag=>{
  const href=tag.match(/href="([^"]+)"/)?.[1]
  if(!href||!href.includes('.css'))return ''
  const file=local(href).slice(1).split('?')[0]
  const sheet=pageFonts(css(read(file),path.posix.dirname(file)+'/'))
  if(!/\brel=/.test(tag)){
    const url='/'+version(file.replace('kalendars/css/','kalendars/ui/css/'),sheet)
    assets['/'+file]=url
    return tag.replace(href,url)
  }
  const id=tag.match(/\bid="([^"]+)"/)?.[1]
  return '<style'+(id?' id="'+id+'"':'')+'>'+sheet+'</style>'
})
const handlers=s=>s.replace(/(on(?:click|input|change|keydown|submit)=")([^"]+)"/g,(_,attr,code)=>attr+code
  // a plain call, or a method of one of the calendar's own objects (__ns.ss(…)): neither is a global of the page
  .replace(/(?<![.\w$])(?!(?:if|return|this|event|document|window)\b)([a-zA-Z_$][\w$]*(?:\.[\w$]+)*)\(/g,'window.RGCalendar.api.$1(')
  .replace(/\bdocument\./g,'window.RGCalendar.root.')+'"')
const inline=s=>handlers(s).replace(/<style([^>]*)>([\s\S]*?)<\/style>/g,(_,attrs,style)=>'<style'+attrs+'>'+css(style,'kalendars/')+'</style>')
 .replace(/(\b(?:src|href|poster)=["'])([^"']+)/g,(_,k,v)=>k+local(v))
const head='<style>#grafiks-app>.side-panel{content-visibility:visible;contain:layout paint style}.mk-cl-game[data-c="candy"] .pc98-root.pc98-embed{background:transparent!important}</style>'+inline(text.split('<head>')[1].split('</head>')[0]).replace(/<title>.*?<\/title>|<meta[^>]+>/g,'')
const body=inline(text.split('<body class="ai-collapsed">')[1].split('</body>')[0])
// Embedded SVG references must remain local, including gradients inside data URLs.
if (/\/kalendars\/[^\s'"()]*%23/i.test(head+body+Object.values(assets).join(' ')))
  throw Error('A calendar asset URL points to an encoded SVG fragment')
const globals=new Set()
const functions=new Set()
for(const {code} of [...scripts,...deferred]){
 for(const m of code.matchAll(/^(?:async )?function (\w+)\(/gm))functions.add(m[1])
 for(const m of code.matchAll(/\bwindow\.([\w$]+)\s*=(?!=)/g))globals.add(m[1])
}
// In the module an element's ownerDocument is the whole app's page, not the calendar: styles, ids and window looked up
// through it are the wrong ones. Use document or getRootNode().
for(const file of [...fs.readdirSync(path.join(base,'kalendars/js'),{recursive:true}).filter(f=>/\.js$/.test(f)).map(f=>'kalendars/js/'+f),'js/radio-dancers.js']){
 if(/\.ownerDocument(?!\.(?:createElement|adoptNode|body)\b)/.test(raw(file)))throw Error('ownerDocument is not the calendar in '+file)
}
// A script that wraps a global (window.f = wrapped) also catches plain f() calls in the iframe version. Inside the
// one module those calls would keep the first f, and the wrapper would be skipped without an error.
const code=[...scripts,...deferred].map(x=>x.code).join('\n')
for(const f of functions){
 const wrapped=new RegExp('\\bwindow\\.'+f+'\\s*=(?!=)(?!\\s*'+f+'\\b)').test(code)
 if(wrapped && new RegExp('(?<![.\\w$])(?<!function )'+f+'\\(').test(code))throw Error('Call window.'+f+'(), it is wrapped by another script')
}
// Every measured rectangle is in the calendar's own px, whatever it is read from: a name, list[i], find(…) or (a || b).
// One left in the window's px beside others in the calendar's moved things aside on an enlarged (2048 px and wider) window.
function rects(s){
 const call='.getBoundingClientRect()'
 for(let at=s.length;(at=s.lastIndexOf(call,at-1))>0;){
  let i=at
  for(;;){
   if(/[)\]]/.test(s[i-1])){
    let depth=0
    do{i--;if(/[)\]]/.test(s[i]))depth++;else if(/[(\[]/.test(s[i]))depth--}while(depth&&i>0)
    if(/[\w$)\]]/.test(s[i-1]))continue
   }else while(/[\w$]/.test(s[i-1]))i--
   if(s[i-1]!=='.')break
   i-=s[i-2]==='?'?2:1
  }
  const of=s.slice(i,at)
  if(!of||of.endsWith('?')||/^(?:return|typeof|await)\b/.test(of))throw Error('Cannot read what is measured: '+s.slice(at-80,at))
  s=s.slice(0,i)+'window.rect('+of+')'+s.slice(at+call.length)
 }
 return s
}
function calendarCode(s){
 // Static styles that are constructed in JS use the same local viewport.
 s=s.replace(/@media\s*\(\s*((?:min|max)-(?:width|height)\s*:\s*[\d.]+px)\s*\)\s*\{/g,'@container schedule ($1){')
 s=units(s)
 return rects(resolveJs(handlers(s)))
 .replace(/\b(modal|panel|_overlay)\.showModal\(\)/g,'window.openLocalDialog($1)')
 .replace('document.head.append(s);','document.head.appendChild(s);')
 .replace(/(?<![\w$]):root\b/g,':where(html)[data-rg-root]')   // the selector, never an object's value (f0:root)
 .replace(/\b(?:window\.)?parent\.postMessage\(/g,'window.sendToHost(')
 .replace(/\bwindow\.parent\b|\bhost\.parent\b|\bwindow\.top\b/g,'rgShell')
 .replace(/\b(window|host)\.addEventListener\(['"]message['"](?!,receive\))/g,"$1.addEventListener('calendar-command'")
 .replace(/(?<![.\w$])inner(Width|Height)\b(?!\s*:)/g,'window.inner$1')
 .replace(/(?<![.\w$])([\w$]+(?:\.[\w$]+)*)\.client([XY])\b/g,'window.pointer$2($1.client$2)')
 .replaceAll('window.frameElement', 'document.host')
 .replaceAll('document.fonts.ready', 'window.fontsReady')
 // every address of a srcset, not only its first: the 2x one is what a sharp screen loads
 .replace(/\bsrcset="([^"]+)"/g,(_,set)=>'srcset="'+set.split(/,\s+/).map(one=>{const [url,size]=one.trim().split(/\s+/);return local(url)+(size?' '+size:'')}).join(', ')+'"')
}
const prefix='const calendarBuildTags='+JSON.stringify(scriptVersions)+', rgShell=globalThis, parent=rgShell, self=window, location=calendarURL, fetch=(...args)=>window.fetch(...args);\n'
for (const {code} of [...scripts,...deferred])for(const m of code.matchAll(/\b(?:Minka|Mk|RG)[A-Z][a-zA-Z0-9_]+/g))globals.add(m[0])
const defs=Object.fromEntries([...globals].filter(k=>!['window','document','location','parent','self','fetch','top','globalThis','name','open','close','closed','onload','event','history'].includes(k)).map(k=>[k,'window.'+k]))
function compile(code,file){
 const diagnostic=process.env.COST_MAP && file==='kalendars/calendar.mjs'
 const result=transformSync(code,{sourcemap:diagnostic?'external':false,loader:'js',charset:'utf8',target:'esnext',sourcefile:file,format:'esm',treeShaking:false,define:defs,minifyWhitespace:true,logLevel:'silent'})
 if(diagnostic){
  const spans=[[0,'scripts/calendar/runtime.mjs']]
  let idx=code.indexOf(source),row=code.slice(0,idx).split('\n').length-1
  for (const {file,code:script} of [...scripts,...deferred]){
   spans.push([row+3,file||'kalendars/index.html (inline '+(row+3)+')'])
   row+=calendarCode(script).split('\n').length+3
  }
  fs.writeFileSync(process.env.COST_MAP+'.map',result.map)
  fs.writeFileSync(process.env.COST_MAP+'.lines',JSON.stringify(spans))
 }
 return result.code
}
const source=[...scripts,...deferred].map(({file,code})=>'\n;\n// '+file+'\n'+calendarCode(code)).join('\n')
const exports=[...functions].map(k=>'if(typeof '+k+'==="function") window.'+k+'='+k+';').join('\n')
if(/window\.parent\b|\.contentDocument\b|\.contentWindow\b/.test(source)){
 const matches=source.split('\n').filter(l=>/window\.parent\b|\.contentDocument\b|\.contentWindow\b/.test(l))
 throw Error('Unconverted calendar frame reference: '+matches[0].slice(0,100))
}
const main='function initialize(window,document,calendarURL){\n'+prefix+exports+'\n'+source+'\n}'
const lazyFiles=new Set([...source.matchAll(/['"]\/kalendars\/(js\/(?:page\/)?[\w.-]+\.js)/g)].map(m=>m[1]))
lazyFiles.add('js/page/coffee-world.js')
for(const f of lazyFiles){
 if(!fs.existsSync('kalendars/'+f))continue
 const s=calendarCode(raw('kalendars/'+f)).replaceAll('document.currentScript','({src:import.meta.url})').replace(/import\(['"]\.\//g,"import('/kalendars/js/page/")
 assets['/kalendars/'+f]='/'+version('kalendars/'+f.replace('js/','ui/'),compile('export function install(window,document,calendarURL){'+prefix+s+'\n}',f))
}
const dynamicCSS=new Set(['mobile-fixes.css','mobile-v2.css','page/coffee-world.css','page/mk-bubble.css'])
for(const m of source.matchAll(/['"]\/kalendars\/css\/([\w./-]+\.css)/g))dynamicCSS.add(m[1])
for(const name of dynamicCSS){
 const file='kalendars/css/'+name
 if(!fs.existsSync(path.join(base,file)))continue
 assets['/'+file]='/'+version('kalendars/ui/css/'+name,pageFonts(css(read(file),path.posix.dirname(file)+'/')))
}
const runtime=raw('scripts/calendar/runtime.mjs').replace('__ASSETS__',()=>JSON.stringify(assets)).replace('__HEAD__',()=>JSON.stringify(head)).replace('__BODY__',()=>JSON.stringify(body))
const file='kalendars/calendar.mjs'
let entry
try{entry=version(file,compile(runtime+'\n'+main,file))}catch(e){ console.log(e.errors?.slice(0,8).map(x=>[x.text,x.location.line,x.location.lineText.slice(0,140)]));process.exit(1) }
const hostCode=raw('scripts/calendar/host.js').replace('__CALENDAR_ENTRY__','./'+entry)
// mobile.html: from here on the frames are other sites' pages (Plānotājs, RG Music), not the calendar; their load event stays
const SHEET_FRAMES='window.__mkFrameGo ='
function shell(s,key){
 const mobile=key==='mobile.html'
 if(mobile)s=s.replace(/  \/\/ One calendar load:[\s\S]*?  function stripAutoLoginParam/, `  window.__mkStartCalendar = function(){
    const node=document.getElementById('calIframe')
    if(node && getToken()) window.RGCalendar.mount(node,calendarSrc(node))
  }
  function notifyIframeAuth(){ window.__mkStartCalendar() }
  function stripAutoLoginParam`)
 if(key==='index.html')s=s.replace("if (['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)", "if (e.target.id==='rgSchedule') return;\n    if (['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)").replace(/    if \(f.src !== new URL\(next[^\n]+/,'    window.RGCalendar.mount(f,next);')
 .replace(/    var f = openCalendar\(\);\s+if \(f && f.contentWindow\)[^\n]+/,'    openCalendar();')
 if(key==='index.html')s=s.replace("radioBatch(([url]) => fetch(url, {priority:'low'}).catch(function () {}));",`
      radioBatch(async ([url]) => {
        try {
          if (await caches.match(url)) return
        } catch {}
        if (!done && !_radioScriptsLoaded && !_radioScriptsLoading) fetch(url,{priority:'low'}).catch(()=>{})
      });`)
 if(key==='js/app-update.js')s=s.replace('return busy(document);','return busy(document) || !!(window.RGCalendar.root && busy(window.RGCalendar.root));').replace(/  \/\/ Events inside the same-origin calendar[\s\S]*?  watchCalendar\(\);/,'')
 if(key==='js/bolus.js')s=s.replace(/      var frames = document.querySelectorAll\('iframe'\);[\s\S]*?      \}\);/,'      _collectWorkersFromStore(window.RGCalendar.api?.__grafiksStore, dateStr, seen, out);')
 if(key==='js/dither-core.js')s=s
 .replaceAll('var docs = [doc];','var docs = host.RGCalendar.root ? [doc,host.RGCalendar.root] : [doc];')
 .replaceAll('doc.querySelectorAll(', 'allRoots(')
 .replace('function editorOpen()',`function allRoots(selector) {
   const a=doc.querySelectorAll(selector), calendar=host.RGCalendar.root
   return calendar ? [...a,...calendar.querySelectorAll(selector)] : a
 }
 function editorOpen()`)
 .replace('scan(doc.documentElement);',`scan(doc.documentElement);
    const el = host.RGCalendar.root?.documentElement;
    if(el){observer.observe(el,{childList:true,subtree:true,attributes:true,attributeFilter:['src','srcset']});scan(el);}`)
 .replace('doc.documentElement.dataset.mkDitherImages = mode;', 'doc.documentElement.dataset.mkDitherImages = mode; if(host.RGCalendar.root)host.RGCalendar.root.documentElement.dataset.mkDitherImages=mode;')
 .replace('var b = e.target.closest && e.target.closest(\'[data-dither-images]\');', 'var b = e.composedPath()[0].closest?.(\'[data-dither-images]\');')
 .replace(/    try \{ var f = doc.getElementById\('calIframe'\).*?\} catch \(_\) \{\}/g,'')
 // Do not touch the independent cross-document players and lunch sheet.
 return s.replace(/<iframe\b([^>]*?)id="calIframe"([^>]*?)><\/iframe>/g,(_,a,b)=>'<section id="rgSchedule" data-base-src="'+(a+b).match(/data-base-src="([^"]+)"/)[1]+'" aria-label="Dežūru grafiks"></section>')
 .replaceAll('calIframe','rgSchedule').replaceAll('#calendarEmbed iframe','#calendarEmbed #rgSchedule')
 .replace(/(?:document\.getElementById|\$)\(['"]rgSchedule['"]\)\??\.content(Window|Document)/g,(_,k)=>'window.RGCalendar.'+(k==='Window'?'api':'root'))
 .replace(/\b(readyFrame|frame|cal|calendarFrame|calFrame|iframe|f|workerFrame)\??\.content(Window|Document)/g,(m,k,prop,i,src)=>{
   if (mobile&&src.lastIndexOf('function rgMusic',i)>src.lastIndexOf('rgSchedule',i))return m
   if(mobile && i>src.indexOf('function stripAutoLoginParam') && i>src.indexOf('mk-sheet-close') && k==='frame')return m
   if(k==='f' && !src.slice(i-330,i).includes('rgSchedule'))return m
   return 'window.RGCalendar.'+(prop==='Window'?'api':'root')
 })
 .replace(/window\.RGCalendar\.api\.postMessage\(/g,'window.RGCalendar.send(')
 .replace(/\b(workerFrame|w)\.postMessage\(/g,(m)=>key==='js/bolus.js'||key==='js/radio-daybook.js'?'window.RGCalendar.send(':m)
 .replace(/window\.(add|remove)EventListener\(['"]message['"](?!,receive\))/g,(m,kind,i,str)=>{
   const next=str.slice(i,i+360)
   if(/rg-music|pusdienas|knownSource|sheetFrame/.test(next))return m
   return 'window.RGCalendar.'+(kind==='add'?'on':'off')+"('calendar'"
 })
 .replace(/(\b(?:frame|readyFrame|cal|calendarFrame|calFrame|iframe|calf)|getElementById\('rgSchedule'\))\??\.addEventListener\('load'/g,(m,k,i,src)=>mobile&&src.includes(SHEET_FRAMES)&&i>src.indexOf(SHEET_FRAMES)?m:m.replace("'load'","'calendar-mounted'"))
 .replace('window.RGCalendar.api.__minkaHostLayout(payload, applyHost)','window.RGCalendar.layout(payload, applyHost)')
 .replace('return window.RGCalendar.api.__minkaGetSelectedDayState();','return window.RGCalendar.selectedDay();')
 .replace(/window.RGCalendar.api.(openStatsModal|closeStatsModal)\(/g,(_,k)=>'window.RGCalendar.'+k.replace('Modal','')+'(')
}
const shared = read('index.html').match(/<script [^>]*src="(?:js\/image-palette|kalendars\/js\/daybook-model)\.js[^"]*"[^>]*><\/script>/g).join('')
const hostFiles=new Map()
for(const name of ['app-update','media-profile','radio-daybook','bolus','dither-core','radio','radio-ambience','radio-dancers','rad-loader']){
 const k='js/'+name+'.js'
 const v=version('js/integrated/'+name+'.js',transformSync(shell(raw(k),k),{minifyWhitespace:true,charset:'utf8'}).code)
 hostFiles.set(k,v)
}
for(const k of ['index.html','mobile.html']){
 let host=shell(read(k),k)
 // a phone draws its own emoji, as kalendars/index.html has it (mk-mobile-shell): iOS left some of the Fluent font's blank
 const shellFonts=[...fonts].filter(f=>k!=='mobile.html'||!f.includes('Fluent Emoji Color'))
 for(const [name,v] of hostFiles)host=host.replaceAll(new RegExp("(['\"])"+name.replace('.','\\.')+"(?:\\?v=[\\w.-]*)?(['\"])","g"),'$1'+v+'$2')
 // contain:paint, not strict: layout containment makes the schedule a layout root of its own, and Chromium then styles
 // everything inside a size container twice (it may not wait for the container's size): 1.3x the iframe's work a day switch.
 host=host.replace('<head>',()=>'<head><script>'+hostCode+'</script><style>#rgSchedule{container:schedule / size;contain:paint;overflow:hidden}'+[...properties.values(),...shellFonts].join('')+'</style>')
 if(k==='mobile.html')host=host.replace('</head>',shared+'</head>')
 if(k==='mobile.html' && !/addEventListener\('load', function\(\)\{\s*if \(window\.__mkFrameBlank/.test(host))throw Error('The phone sheets (RG Music, Plānotājs) no longer hear their frames load')
 if(host.includes('fluentmoji/')===(k==='mobile.html'))throw Error('Wrong emoji font in '+k)
 if(!host.includes('<section id="rgSchedule"') || !host.includes('window.RGCalendar.mount(') || host.includes('calIframe'))throw Error('Invalid calendar shell '+k)
 write(k,host)
}
const revision=hash(['index.html','mobile.html','sw.js'].map(read).join('')+[...properties.values()].join('')+entry+hostCode+[...hostFiles.values()].join(''))
const font=[...fonts].join('').match(/kalendars\/assets\/fluentmoji\/colrv1\/chunk-012\.woff2[^')"]*/)?.[0]
const loader=raw('js/dither-loader.js').match(/data\/loader-shapes\.gif[^'"]*/)?.[0]
const extras=[font,loader].filter(Boolean).map(u=>'appUrl('+JSON.stringify(u)+'),').join('\n')
write('sw.js',read('sw.js').replace(/const CACHE = '([^']+)';/,"const CACHE = '$1-cal-"+revision+"';")
 .replace("appUrl('kalendars/index.html'),",extras)
 .replace("        return new Response('', { status: 503, statusText: 'Offline' });",line=>`
        if(parsedUrl.origin===self.location.origin && parsedUrl.pathname.startsWith('/data/loader-') && parsedUrl.pathname.endsWith('.gif')){
          const fallback=await caches.match(appUrl(${JSON.stringify(loader)}))
          if(fallback)return fallback
        }
${line}`))
console.log(entry,functions.size,globals.size)

// A fast rebuild can accidentally combine one dist's entry points with
// another dist's assets. Reject it locally before the SW serves a 503.
const checked=new Map()
for(const name of ['index.html','mobile.html','sw.js']){
 const built=fs.readFileSync(path.join(out,name),'utf8')
 for(const [,file,expected] of built.matchAll(/['"`(]\.?(?:\/)?([\w./-]+)\?v=[\w-]+\.([a-f0-9]{8})['"`)]/g)){
  if(file.includes('..')||file.startsWith('/'))continue
  if(!checked.has(file))checked.set(file,hash(fs.readFileSync(path.join(out,file))))
  if(checked.get(file)!==expected)throw Error('Version mismatch in '+name+' for '+file+'. Rebuild from a single dist without FAST.')
 }
}
console.log('Verified entry point assets',checked.size)
