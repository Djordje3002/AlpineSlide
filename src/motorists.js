import {reflectObjects} from './reflection.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Each vehicle has one painted mesh and one unlit mesh. Clone the small
// fleet along the road and draw only cars within the visible stretch.
export function motorists(group,track){
  const paints=[0xeec049,0x1d8a85,0xe9edf5,0x8e2139,0x3467a0,0xef622a]
  const dark=0x142138,chrome=0x98a9bd
  const shaded=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
  const lit=new T.MeshBasicMaterial({vertexColors:true})
  const c=document.createElement('canvas')
  c.width=c.height=64
  const ctx=c.getContext('2d'),r=ctx.createRadialGradient(32,32,0,32,32,32)
  r.addColorStop(0,'#fff');r.addColorStop(.22,'#ffffff66');r.addColorStop(1,'#ffffff00')
  ctx.fillStyle=r;ctx.fillRect(0,0,64,64)
  const map=new T.CanvasTexture(c)
  const glow=new T.SpriteMaterial({map,color:0xffd686,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const pool=new T.MeshBasicMaterial({map,color:0xffdf9f,transparent:true,opacity:.49,blending:T.AdditiveBlending,depthWrite:false})
  const shadow=new T.MeshBasicMaterial({map,color:0x020817,transparent:true,opacity:.99,depthWrite:false})
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  function make(paint,i){
    const root=new T.Group(),parts=[[],[]]
    function add(g,col,x,y,z,light=false){
      const color=new T.Color(col),buf=[]
      for(let k=0;k<g.attributes.position.count;k++)buf.push(color.r,color.g,color.b)
      g.setAttribute('color',new T.Float32BufferAttribute(buf,3))
      parts[+light].push(g.translate(x,y,z))
    }
    const box=(t,x,y,z,w,h,l,light)=>add(new T.BoxGeometry(w,h,l),t,x,y,z,light)
    const van=i===2||i===5,taxi=i===0
    const roof=van?2.02:1.42
    box(dark,0,.36,0,1.71,.2,4.22)
    box(paint,0,.67,0,1.78,.54,4.15)
    box(0x37506a,0,(roof+.87)/2,van?-.39:-.21,1.58,roof-.87,van?3.13:2.44)
    box(paint,0,roof,van?-.39:-.21,1.68,.105,van?3.24:2.51)
    box(dark,0,.87,0,1.8,.065,4.09)
    if(!van){
      add(new T.BoxGeometry(1.54,.61,.12).rotateX(-.49),0x5c728a,0,1.15,1.13)
    }
    for(const side of [-1,1]){
      for(const z of [van?-1.91:-1.39,0,van?1.13:.97])
        box(paint,.78*side,(roof+.87)/2,z,.066,roof-.86,.102)
      if(van)box(paint,.79*side,1.4,-.96,.04,1.12,1.96)
      box(dark,.89*side,1.04,.82,.24,.11,.16)
      box(dark,0,.455,side*2.087,1.82,.16,.132)
      box(chrome,0,.534,side*2.1,1.79,.049,.12)
      box(0xeae3cf,0,.405,side*2.17,.45,.108,.018)
      for(const z of [-1.32,1.32]){
        add(new T.CylinderGeometry(.33,.33,.24,12).rotateZ(Math.PI/2),0x0f1523,.79*side,.336,z)
        add(new T.CylinderGeometry(.216,.216,.251,12).rotateZ(Math.PI/2),chrome,.79*side,.336,z)
        box(dark,.92*side,.336,z,.021,.16,.16)
      }
      box(0xff3521,.62*side,.722,-2.085,.43,.19,.06,true)
      box(0xfff2c5,.605*side,.712,2.093,.43,.2,.068,true)
      box(0xff9f26,.821*side,.711,2.093,.072,.19,.068,true)
      const lamp=new T.Sprite(glow)
      lamp.position.set(.61*side,.73,2.21);lamp.scale.set(2.2,1.55,1);root.add(lamp)
      if(taxi)for(let n=-5;n<=5;n++)box(n%2?dark:0xffffcc,.896*side,.75,n*.25,.02,.126,.25)
    }
    box(dark,0,.71,2.098,.74,.21,.069)
    for(let n=-1;n<=1;n++)box(chrome,0,.71+.064*n,2.14,.7,.022,.023)
    if(taxi)box(0xffcf47,0,1.59,-.1,.61,.23,.26,true)
    if(i===1||i===3){
      for(const z of [-.66,.54])box(dark,0,1.54,z,1.61,.09,.14)
      for(let n=0;n<3;n++)add(new T.ConeGeometry(.43-n*.067,1.43,9).rotateX(-Math.PI/2),0x10503f,0,1.96,.42-.47*n)
      for(const z of [-.42,.37])box(0xeeb348,0,1.9,z,.71,.71,.038)
    }
    for(const [k,geos] of parts.entries()){
      root.add(new T.Mesh(mergeGeometries(geos),k?lit:shaded))
      for(const g of geos)g.dispose()
    }
    for(const [material,w,l,z] of [[shadow,4.2,7.6,0],[pool,5,10,4.52]]){
      const m=new T.Mesh(plane,material)
      m.position.set(0,.047,z);m.scale.set(w,1,l);root.add(m)
    }
    reflectObjects(root)
    return root
  }
  const types=paints.map(make),fleet=[]
  return run=>{
    for(const car of run.traffic){
      const node=fleet[car.id]??=types[car.id%types.length].clone()
      if(!node.parent)group.add(node)
      const p=track.at(car.s,car.side)
      node.visible=Math.hypot(p.x-run.pos.x,p.z-run.pos.z)<165
      if(!node.visible)continue
      node.position.set(p.x,0,p.z);node.rotation.y=-p.h
    }
  }
}
