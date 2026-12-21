// One lifetime per embedded board. The embedding owner calls destroy synchronously.
// The independent page uses the same visibility and BFCache path.
export function boardLifetime({tick,pause,resume,release}) {
  const events=new AbortController()
  let mounted=false, active=false, frozen=false, raf=0, dead=false
  const run=t=>{ raf=0; if(active){ tick(t); if(active)raf=requestAnimationFrame(run) } }
  function activate(){
    if(!mounted||active||dead||frozen||document.hidden)return
    active=true
    resume()
    raf=requestAnimationFrame(run)
  }
  function deactivate(){
    if(!active)return
    active=false
    cancelAnimationFrame(raf)
    raf=0
    pause()
  }
  function suspend(){ frozen=true; deactivate() }
  function thaw(){ frozen=false; sync() }
  let covered=false
  function sync(){
    if(document.hidden||covered||frozen)deactivate()
    else activate()
  }
  function mount(){
    if(dead||mounted)return
    mounted=true
    const opt={signal:events.signal}
    document.addEventListener('visibilitychange',sync,opt)
    document.addEventListener('freeze',suspend,opt)
    document.addEventListener('resume',thaw,opt)
    window.addEventListener('pagehide',e=>e.persisted?suspend():destroy(),opt)
    window.addEventListener('pageshow',thaw,opt)
    sync()
  }
  function destroy(){
    if(dead)return
    dead=true
    events.abort()
    try{ deactivate() }finally{ release() }
  }
  return {mount,suspend,resume:thaw,setCovered(value){covered=value;sync()},destroy,signal:events.signal}
}

// Shared geometries/materials and cached textures may occur in multiple scene nodes.
export function releaseScenes(...views){
  const seen=new Set()
  function free(x){
    if(!x||seen.has(x))return
    seen.add(x)
    if(x.isMaterial){
      for(const value of Object.values(x))if(value?.isTexture)free(value)
      for(const u of Object.values(x.uniforms||{}))if(u?.value?.isTexture)free(u.value)
    }
    try{x.dispose?.()}catch{}
    if(x.isTexture && typeof ImageBitmap!=='undefined' && x.image instanceof ImageBitmap)x.image.close()
  }
  for(const view of views){
    if(!view)continue
    view.scene?.traverse(obj=>{
      free(obj.geometry)
      if(Array.isArray(obj.material))obj.material.forEach(free)
      else free(obj.material)
      if(obj.isInstancedMesh)free(obj)
    })
    for(const map of [view.fruitTex,view.fruitTextures]){
      map?.forEach(free)
      map?.clear()
    }
    Object.values(view.videoTexMap||{}).forEach(free)
    free(view.environmentTarget)
    view.scene?.clear()
    free(view.renderer)
    try{view.renderer?.forceContextLoss()}catch{}
  }
}
