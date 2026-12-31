import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// A separate near field keeps the wheel and dials at their physical size
// when the outside camera changes focal length. Units are half screen heights.
export function createCockpit(renderer){
  const scene=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,.01,8)
  eye.position.z=4
  const dash=new T.Group(),wheel=new T.Group()
  scene.add(dash);dash.add(wheel)
  const lamp=new T.DirectionalLight(0xffebd5,2.6)
  lamp.position.set(-1,4,1)
  const fill=new T.HemisphereLight(0xbfdcff,0x6a708d,1.52)
  scene.add(fill,lamp)
  const mat=color=>new T.MeshStandardMaterial({color,roughness:.6})
  const dark=mat(0x10151c),trim=mat(0x27303b),leather=mat(0x1b2026),metal=mat(0xa3a9b1)
  const hood=mat(0xffffff),piping=mat(0xfcab4e)
  const mesh=(group,geo,material,x,y,z)=>{
    const obj=new T.Mesh(geo,material)
    obj.position.set(x,y,z);group.add(obj);return obj
  }
  const box=(group,m,x,y,z,w,h,d,r=.005)=>mesh(group,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z)
  const ring=(group,m,x,y,z,r,thickness)=>mesh(group,new T.TorusGeometry(r,thickness,12,96),m,x,y,z)
  // Bonnet, rubber seal, fascia, paired vents and the binnacle.
  const bonnet=box(scene,hood,.14,-.782,-.55,3.1,.39,.52,.15)
  bonnet.rotation.x=.24
  box(scene,dark,0,-.88,-.33,8,.52,.15,.07)
  box(scene,trim,0,-.91,-.21,8,.52,.22,.07)
  box(scene,leather,0,-.945,-.09,8,.5,.19,.04)
  box(scene,metal,0,-.973,.018,8,.009,.015)
  for(const side of [-1,1]){
    for(let i=0;i<2;i++){
      const x=side*(.83+i*.32)
      box(dash,dark,x,-.848,.013,.31,.19,.04,.022)
      for(let j=-3;j<=3;j++)box(dash,trim,x,-.848+j*.021,.04,.28,.009,.01)
      box(dash,metal,x-.045,-.848,.05,.039,.014,.013)
    }
  }
  box(dash,trim,0,-.878,.03,1.04,.54,.25,.122)
  box(dash,dark,0,-.88,.062,1.012,.516,.25,.113)
  // Dials are printed once. Only the needles and wheel move at frame rate.
  const dial=document.createElement('canvas')
  dial.width=1392;dial.height=480
  const ctx=dial.getContext('2d'),texture=new T.CanvasTexture(dial)
  texture.colorSpace=T.SRGBColorSpace
  mesh(dash,new T.PlaneGeometry(.87,.30),new T.MeshBasicMaterial({map:texture}),0,-.805,.19)
  const angle=f=>Math.PI*(1.23-1.46*f)
  const needles=[]
  function instrument(x,r,max,step,unit,accent){
    ctx.save();ctx.translate(696+x*1600,240)
    const arc=(radius,a,b,color,width)=>{
      ctx.beginPath();ctx.arc(0,0,radius,a,b);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
    }
    const glass=ctx.createLinearGradient(0,-r,0,r)
    glass.addColorStop(0,'#343c4a');glass.addColorStop(.56,'#121720');glass.addColorStop(1,'#181c24')
    ctx.fillStyle=glass;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill()
    arc(r,0,Math.PI*2,'#556171',4)
    if(max===8)arc(r-16,-angle(.8),-angle(1),'#fa4634',18)
    const n=max/step*4
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=accent
    ctx.font='bold '+Math.round(r*.157)+'px Arial'
    for(let i=0;i<=n;i++){
      const a=angle(i/n),c=Math.cos(a),s=-Math.sin(a),big=i%4===0
      const len=big?.79:.89
      ctx.beginPath();ctx.moveTo(c*r*.96,s*r*.96);ctx.lineTo(c*r*len,s*r*len)
      ctx.strokeStyle=accent;ctx.lineWidth=big?5:2;ctx.stroke()
      if(big)ctx.fillText(i*step/4,c*r*.66,s*r*.66)
    }
    ctx.font='bold '+Math.round(r*.128)+'px Arial';ctx.fillText(unit,0,r*.44)
    ctx.restore()
    if(needles.length===4)return
    const hand=new T.Group();hand.position.set(x,-.805,.205);dash.add(hand)
    const red=new T.MeshBasicMaterial({color:0xff5435})
    box(hand,red,r*.000215,0,0,r*.000695,.004,.004)
    mesh(hand,new T.CylinderGeometry(.012,.012,.011,20),trim,0,0,.006).rotation.x=Math.PI/2
    needles.push(hand)
  }
  function print(model){
    ctx.fillStyle='#090e16';ctx.fillRect(0,0,dial.width,dial.height)
    const accent=model==='W201'?'#ffe5aa':'#ff9b55'
    instrument(-.146,221,200,20,'km/h',accent)
    instrument(.146,221,8,1,'×1000',accent)
    instrument(-.357,116,100,25,'GAS %',accent)
    instrument(.357,116,60,15,'SLIP °',accent)
    texture.needsUpdate=true
  }
  // Stitched rim and contrasting centre mark rotate with steering lock.
  wheel.position.set(0,-1.074,.39)
  ring(wheel,leather,0,0,0,.477,.046)
  ring(wheel,trim,0,0,.026,.449,.004)
  mesh(wheel,new T.TorusGeometry(.477,.047,12,8,.053),piping,0,0,0).rotation.z=Math.PI/2-.0265
  for(const side of [-1,1]){
    box(wheel,dark,side*.31,.045,0,.36,.084,.065,.03).rotation.z=side*.17
    box(wheel,trim,side*.31,.056,.032,.3,.027,.02).rotation.z=side*.17
  }
  box(wheel,leather,0,0,.053,.47,.246,.13,.06)
  const badge=ring(wheel,metal,0,.024,.124,.051,.005)
  const star=new T.Group()
  wheel.add(star)
  for(let i=0;i<3;i++){
    const a=i*2*Math.PI/3
    box(star,metal,-.025*Math.sin(a),.024+.025*Math.cos(a),.124,.006,.052,.005).rotation.z=a
  }
  const stripes=new T.Group()
  wheel.add(stripes)
  for(const [i,color] of [0x78d5ff,0x1c50c6,0xef3d2e].entries()){
    box(stripes,mat(color),(i-1)*.024,.024,.124,.021,.053,.005).rotation.z=-.35
  }
  const pillars=[-1,1].map(side=>{
    const bar=box(scene,dark,0,.24,-.15,.138,2.3,.18,.04)
    bar.rotation.z=-side*.30
    return bar
  })

  // A horizontally reversed, low-resolution second camera. No screen readbacks.
  const rear=new T.PerspectiveCamera(23,3.7,.12,339)
  const target=new T.WebGLRenderTarget(444,120)
  const mirror=new T.Group();scene.add(mirror)
  box(mirror,dark,0,.144,-.05,.047,.23,.04)
  box(mirror,trim,0,0,0,.795,.238,.07,.034)
  box(mirror,dark,0,0,.025,.785,.23,.065,.033)
  const glass=new T.PlaneGeometry(.74,.20)
  const uv=glass.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i))
  mesh(mirror,glass,new T.MeshBasicMaterial({map:target.texture,color:0xe0eeff}),0,0,.062)
  let last=-1,model
  return (world,d,car,paint,rpm,gas,time,surface,eco)=>{
    const a=renderer.domElement.width/renderer.domElement.height
    eye.left=-a;eye.right=a;eye.updateProjectionMatrix()
    if(model!==car){
      model=car
      print(car)
      badge.visible=star.visible=car==='W201';stripes.visible=!star.visible
    }
    hood.color.set(paint)
    const size=Math.min(1,a*1.64)
    dash.scale.setScalar(size);dash.position.set(-Math.max(0,Math.min(.16,(a-.7)*.24)),size-1,0)
    bonnet.position.y=-.782-.055*(1-size)
    pillars[0].position.x=-a+.015;pillars[1].position.x=a-.015
    wheel.rotation.z=-d.steer*1.95
    needles[0].rotation.z=angle(Math.min(1,Math.abs(d.speed)*3.6/200))
    needles[1].rotation.z=angle(Math.min(1,rpm/8000))
    needles[2].rotation.z=angle(Math.min(1,Number(gas)||0))
    needles[3].rotation.z=angle(Math.min(1,Math.abs(d.slip)*3/Math.PI))
    mirror.visible=a>1.1&&!eco
    if(mirror.visible){
      const scale=Math.min(.94,a*.47)
      mirror.position.set(.382*a,.86,0);mirror.scale.setScalar(scale)
      if(time-last>=1/18||last<0||last>time){
        last=time
        rear.position.set(d.x,1.26,d.z)
        rear.rotation.set(-.044,d.yaw+Math.PI,0,'YXZ')
        const enabled=surface.resolution.value.z
        surface.resolution.value.z=0
        renderer.setRenderTarget(target);renderer.render(world,rear);renderer.setRenderTarget(null)
        surface.resolution.value.z=enabled
      }
    }
    renderer.autoClear=false;renderer.clearDepth();renderer.render(scene,eye);renderer.autoClear=true
  }
}
