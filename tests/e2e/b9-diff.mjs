import {PNG} from 'pngjs'
import pixelmatch from 'pixelmatch'
import fs from 'node:fs'
const tag=process.argv[2]
const dir=tag.slice(0,tag.lastIndexOf('/')+1),prefix=tag.slice(dir.length)
for(const name of fs.readdirSync(dir).filter(x=>x.startsWith(prefix+'-B-')&&x.endsWith('.png'))){
 const [a,b]=['B','C'].map(k=>PNG.sync.read(fs.readFileSync(dir+name.replace('-B-','-'+k+'-'))))
 const {width:w,height:h}=a
 const diff=new PNG({width:w,height:h})
 const pixels=pixelmatch(a.data,b.data,diff.data,w,h,{threshold:0.08,diffMask:true})
 const grid=new Map()
 for(let n=0;n<w*h;n++)if(diff.data[n*4+3]){
  const key=Math.floor((n%w)/48)*48+','+Math.floor(n/w/48)*48
  grid.set(key,(grid.get(key)||0)+1)
 }
 const areas=[...grid].sort((a,b)=>b[1]-a[1])
 console.log(name,pixels,JSON.stringify(areas.slice(0,4)))
 if(!areas.length)continue
 const sheet=new PNG({width:720,height:Math.min(5,areas.length)*144})
 areas.slice(0,5).forEach(([xy],i)=>{
  let [x,y]=xy.split(',').map(Number)
  x=Math.max(0,Math.min(w-240,x-96));y=Math.max(0,Math.min(h-144,y-48))
  for(const [j,p] of [a,b,diff].entries())PNG.bitblt(p,sheet,x,y,240,144,j*240,i*144)
 })
 fs.writeFileSync(dir+name.replace('-B-','-local-'),PNG.sync.write(sheet))
}
