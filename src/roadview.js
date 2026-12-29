import {motorists} from './motorists.js'
import {targets} from './targets.js'
import * as T from 'three'
import {createVillage} from './village.js'
import {createSnow} from './snow.js'
import {clamp} from './routes.js'

// Only one road is kept in GPU memory. The smaller plaza stays ready for
// the garage camera and the five original practice events.
export function roadView(scene,track){
  const group=new T.Group()
  scene.add(group)
  const village=createVillage(group,track)
  const snow=createSnow(group,track)
  const signs=targets(group,track),cars=motorists(group,track)
  const updateTargets=(run,t)=>{signs(run,t);cars(run)}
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
  function drawMap(canvas,d,run){
    const c=canvas.getContext('2d')
    c.clearRect(0,0,300,300);c.drawImage(map,0,0)
    for(const gate of run.gates){
      c.beginPath();c.arc(x(gate.p),y(gate.p),9,0,Math.PI*2)
      c.fillStyle=gate.result==='miss'?'#eb6552':gate.result?'#68fbb9':'#ffdf66'
      c.fill();c.lineWidth=4;c.strokeStyle='#192033';c.stroke()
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

export function followRoad(camera,d,run,angle,portrait,shake){
  const v=Math.abs(d.speed)
  const s=Math.sin(angle),c=Math.cos(angle)
  const arm=6.55+v*.044+(portrait?1.68:0)
  const bank=clamp((d.lateral||0)/17,-1,1)
  const pitch=clamp((d.accel||0)/17,-1,1)
  const remaining=run.track.length-run.along-22
  const park=run.parking?1-T.MathUtils.smoothstep(remaining,8,32):0
  let x=d.x+arm*s,z=d.z+arm*c
  const p=run.track.locate(x,z,run.along)
  // Slide the camera along the road instead of through houses or lamp posts.
  const overflow=p.side-clamp(p.side,-run.track.width+.35,run.track.width-.35)
  x-=overflow*Math.cos(p.h);z-=overflow*Math.sin(p.h)
  const retract=clamp(1-Math.hypot(d.x-x,d.z-z)/arm,0,1)
  const ahead=(4.6+v*.033)*(1-retract)**2
  const px=T.MathUtils.lerp(x,d.x*.77+2.6*.23,park)
  const pz=T.MathUtils.lerp(z,d.z+3.6,park)
  camera.position.set(px,T.MathUtils.lerp(2.54+v*.028+retract*4.8+shake-.1*pitch,portrait?15:12,park),pz)
  camera.lookAt(T.MathUtils.lerp(d.x-s*ahead+bank*c*.56,d.x*.75+2.6*.25,park),
    .61*(1-park),T.MathUtils.lerp(d.z-c*ahead-bank*s*.56,d.z+clamp((22-d.z)*.4,-2.2,2.2),park))
  camera.rotateZ(-bank*.022*(1-park))
  camera.fov=T.MathUtils.lerp((portrait?69:55)+Math.min(v,40)*.37,portrait?71:60,park)
  camera.updateProjectionMatrix()
}
