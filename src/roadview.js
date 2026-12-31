import {motorists} from './motorists.js'
import {targets} from './targets.js'
import * as T from 'three'
import {createVillage} from './village.js'
import {createSnow} from './snow.js'

// Only one road is kept in GPU memory. The smaller plaza stays ready for
// the garage camera and the five original practice events.
export function roadView(scene,track){
  const group=new T.Group()
  scene.add(group)
  const village=createVillage(group,track)
  const snow=createSnow(group,track)
  const event=new T.Group()
  group.add(event)
  const signs=targets(event,track),cars=motorists(event,track)
  const updateTargets=(run,t)=>{
    event.visible=!run.free
    if(event.visible){signs(run,t);cars(run)}
  }
  const samples=[]
  for(let s=0;s<track.length;s+=3)samples.push(track.at(s))
  const xs=samples.map(p=>p.x),zs=samples.map(p=>p.z)
  const cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2
  const zoom=249/Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))
  const x=p=>150+(p.x-cx)*zoom,y=p=>150+(p.z-cz)*zoom
  const map=document.createElement('canvas')
  map.width=map.height=300
  const m=map.getContext('2d')
  m.lineCap=m.lineJoin='round'
  function outline(points,color,width){
    m.beginPath()
    for(const p of points)m.lineTo(x(p),y(p))
    m.lineWidth=width;m.strokeStyle=color;m.stroke()
  }
  const path=[...samples,samples[0]]
  outline(path,'#0c203bd9',20);outline(path,'#f2f8ff',10)
  for(const t of track.turns)outline(samples.filter(p=>p.s>=t.s&&p.s<=t.end),'#ffad3b',11)
  const p=samples[0]
  m.fillStyle='#fff';m.fillRect(x(p)-12,y(p)-3,24,6)
  function drawMap(canvas,d,run,ghost){
    const c=canvas.getContext('2d')
    c.clearRect(0,0,300,300);c.drawImage(map,0,0)
    if(run.along>0){
      const travelled=Math.floor(Math.min(run.along,track.length)/3)
      c.beginPath()
      for(let i=0;i<=travelled&&i<samples.length;i++)c.lineTo(x(samples[i]),y(samples[i]))
      c.lineWidth=6;c.strokeStyle='#64f9d2';c.stroke()
    }
    for(const gate of run.gates){
      c.beginPath();c.arc(x(gate.p),y(gate.p),9,0,Math.PI*2)
      c.fillStyle=gate.result==='miss'?'#eb6552':gate.result?'#68fbb9':'#ffdf66'
      c.fill();c.lineWidth=4;c.strokeStyle='#192033';c.stroke()
    }
    if(ghost){
      c.beginPath();c.arc(x(ghost),y(ghost),10,0,Math.PI*2)
      c.fillStyle='#58f4ff';c.fill();c.lineWidth=4;c.strokeStyle='#142948';c.stroke()
    }
    c.save();c.translate(x(d),y(d));c.rotate(-d.yaw)
    c.beginPath();c.moveTo(0,-18);c.lineTo(14,14);c.lineTo(0,9);c.lineTo(-14,14);c.closePath()
    c.fillStyle='#ff4223';c.fill();c.lineWidth=4;c.strokeStyle='#fff';c.stroke();c.restore()
  }
  function dispose(){
    scene.remove(group)
    const resources=new Set()
    group.traverse(o=>{
      if(o.isInstancedMesh)resources.add(o)
      if(o.geometry)resources.add(o.geometry)
      if(o.material){
        resources.add(o.material)
        if(o.material.map)resources.add(o.material.map)
        for(const u of Object.values(o.material.uniforms||{}))if(u.value?.isTexture&&!u.value.isRenderTargetTexture)resources.add(u.value)
      }
    })
    for(const r of resources)r.dispose()
  }
  return {track,group,dispose,snow,village,drawMap,updateTargets}
}
