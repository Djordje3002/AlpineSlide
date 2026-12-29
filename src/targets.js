import {reflectObjects} from './reflection.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {bay,gatesFor} from './precision.js'

function basic(color,opacity=1){
  return new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1,side:T.DoubleSide})
}
function placard(parent,text,width,height,x,y,z,bg='#142039',fg='#fff0b3'){
  const c=document.createElement('canvas')
  c.width=768;c.height=Math.round(c.width*height/width)
  const ctx=c.getContext('2d')
  ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height)
  ctx.strokeStyle=fg;ctx.lineWidth=7;ctx.strokeRect(7,7,c.width-14,c.height-14)
  ctx.fillStyle=fg;ctx.font='900 italic '+Math.round(c.height*.63)+'px Arial'
  ctx.textBaseline='middle';ctx.textAlign='center'
  ctx.fillText(text,380,c.height*.54,690)
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  const mesh=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:tex}))
  mesh.position.set(x,y,z);parent.add(mesh)
  return mesh
}
function kit(parent){
  const groups=new Map()
  function box(m,x,y,z,w,h,d,rz=0,ry=0){
    const g=new T.BoxGeometry(w,h,d)
    g.rotateZ(rz);g.rotateY(ry);g.translate(x,y,z)
    if(!groups.has(m))groups.set(m,[])
    groups.get(m).push(g)
  }
  function finish(){
    for(const [material,geos] of groups){
      parent.add(new T.Mesh(mergeGeometries(geos),material))
      for(const g of geos)g.dispose()
    }
  }
  return {box,finish}
}
function chevron(box,m,x,z,w){
  for(const side of [-1,1])box(m,x+side*w*.225,.028,z,w*.57,.01,.18,0,-side*.55)
}
function arch(group,track,g){
  const root=new T.Group()
  root.position.set(g.p.x,0,g.p.z);root.rotation.y=-g.p.h;group.add(root)
  const lamp=basic(0xffcb47),cream=basic(0xfff3d1),ink=basic(0x141e30),red=basic(0xe63827),wash=basic(0xffae38,.19)
  const {box,finish}=kit(root),a=g.half+.14
  for(const sign of [-1,1]){
    const x=a*sign
    box(ink,x,.22,0,.72,.44,.71)
    box(lamp,x,.48,0,.68,.12,.66)
    box(ink,x,2.64,0,.37,4.35,.33)
    box(lamp,x-sign*.17,2.55,.155,.079,4.18,.091)
    for(let j=0;j<12;j++)box(j%2?red:cream,x,.73+j*.32,.195,.31,.27,.05,-sign*.23)
    box(lamp,x,4.91,0,.44,.21,.49)
    for(let i=0;i<3;i++)box(lamp,x-sign*(.55+i*.38),4.54,.1,.21,.36,.12,sign*-.36)
    box(wash,x,.022,0,1.25,.008,3.5)
    box(cream,sign*(a-.43),.023,0,.67,.01,.32)
  }
  box(ink,0,4.56,0,2*a,.57,.33)
  box(lamp,0,4.22,0,2*a,.075,.29)
  box(cream,0,4.88,0,2*a+.46,.095,.56)
  placard(root,'DRIFT    /    0'+(g.index+1),4.65,.86,0,4.67,.21)
  box(wash,0,.014,0,2*a,.012,2.8)
  for(let j=-5;j<=5;j++)box(lamp,j*a/5.7,.028,0,a*.12,.011,.1)
  // A curved dotted approach shows where the gate lines up with the road.
  for(let i=1;i<=8;i++){
    const p=track.at(g.s-i*3.2,g.side)
    const dx=p.x-g.p.x,dz=p.z-g.p.z
    const x=dx*Math.cos(g.p.h)+dz*Math.sin(g.p.h)
    const z=-dx*Math.sin(g.p.h)+dz*Math.cos(g.p.h)
    chevron(box,i%2?lamp:cream,x,z,1.25)
  }
  finish()
  reflectObjects(root)
  return {root,lamp,wash}
}

function parking(group){
  const root=new T.Group()
  root.position.set(bay.x,0,-bay.s);group.add(root)
  const cyan=basic(0x45f2ed),halo=basic(0x32f6ff,.16),white=basic(0xf5fffe),ink=basic(0x152c43)
  const {box,finish}=kit(root)
  const {halfWidth:w,halfLength:l}=bay
  box(halo,0,.019,0,2*w,.014,2*l)
  for(const s of [-1,1]){
    box(cyan,s*w,.034,0,.145,.013,2*l)
    box(cyan,0,.034,s*l,2*w,.013,.14)
    for(const b of [-1,1]){
      box(white,s*(w-.47),.047,b*l,.97,.01,.22)
      box(white,s*w,.047,b*(l-.52),.22,.01,1.05)
    }
    for(let k=0;k<14;k++)box(cyan,s*(w+.44),.022,(k-6.5)*.62,.54,.012,.22,0,-s*.73)
    for(let k=0;k<3;k++){
      const z=l+7.5+k*5
      box(white,s*(w+.33),.24,z,.39,.48,.38)
      box(cyan,s*(w+.33),.59,z,.3,.27,.3)
    }
  }
  for(let j=0;j<7;j++)chevron(box,cyan,0,l+2+j*3.55,1.48)
  // Two painted adjacent stalls, and a roadside blue parking sign.
  for(let j=0;j<2;j++){
    const x=-w-3.55*(j+1)
    box(white,x,.025,0,.09,.014,l*2)
    box(white,x+1.77,.025,-l,3.55,.014,.09)
  }
  box(ink,w+1.02,1.65,-l-.45,.11,3.3,.12)
  placard(root,'P',1.35,1.52,w+1.02,2.85,-l-.34,'#154cbd','#ffffff')
  const paint=placard(root,'P',2,2.25,0,.038,0,'#207e91','#ffffff')
  paint.rotation.x=-Math.PI/2
  finish()
  return {root,cyan,halo}
}

export function targets(group,track){
  const posts=gatesFor(track).map(g=>arch(group,track,g))
  const spot=parking(group)
  return (run,t)=>{
    for(const [i,g] of run.gates.entries()){
      const {root,lamp,wash}=posts[i]
      root.visible=g.s-run.along<158&&g.s-run.along>-6
      if(!root.visible)continue
      const col=g.result==='miss'?0xff4030:g.result?0x4bf9bc:0xffc53a
      lamp.color.set(col);wash.color.set(col);wash.opacity=.19+.06*Math.sin(5*t)
    }
    spot.root.visible=run.track.length-run.along<145
    if(!spot.root.visible)return
    const ready=run.park?.inside&&run.park.aligned
    spot.cyan.color.set(ready?0x69ff84:0x62fbff)
    spot.halo.color.copy(spot.cyan.color)
    spot.halo.opacity=.16+.08*Math.sin(4*t)+run.parked*.5
  }
}
