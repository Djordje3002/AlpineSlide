import {clamp,wrap} from './routes.js'

const tau=2*Math.PI
const mix=(a,b,t)=>a+(b-a)*t
const ease=(dt,rate)=>-Math.expm1(-dt*rate)
const smooth=t=>t*t*(3-2*t)
const garageWide={x:.68,y:.49,width:.55,height:.55}
const garageTall={x:.5,y:.445,width:.91,height:.28}
const studioWide={x:.5,y:.46,width:.78,height:.7}
const studioTall={x:.5,y:.46,width:.92,height:.61}
const views=['Chase','Cockpit','Close','Wide','Overhead']

// Project a body envelope shared by the three cars. The nearer end fills
// more of the image than the farther one, especially close to a wall.
function silhouette(angle,flat,up,distance,x=0,y=0){
  const s=Math.sin(angle),c=Math.cos(angle)
  let left=Infinity,right=-Infinity,low=Infinity,high=-Infinity
  for(const u of [-1,1])for(const v of [-2.39,2.39])for(const h of [-.7,.82]){
    const z=u*s+v*c
    const depth=distance-z*flat-h*up
    const sx=(x+u*c-v*s)/depth,sy=(y+h*flat-z*up)/depth
    left=Math.min(left,sx);right=Math.max(right,sx)
    low=Math.min(low,sy);high=Math.max(high,sy)
  }
  return {left,right,low,high}
}

// Move the sensor window while keeping the optical axis on the car.
function showroom(camera,d,orbit,elevation,zoom,frame){
  const a=camera.aspect,tall=a<=.8
  const {x,y,width,height}=frame
  const pitch=clamp((tall?.155:clamp(.31-.116*a,.072,.155))+elevation,-.044,1.23)
  // The larger portrait radius still clears the tree in the middle of the ice.
  const radius=tall?9.55:7.45
  const up=Math.sin(pitch),flat=Math.cos(pitch)
  const {left,right,low,high}=silhouette(orbit-d.yaw,flat,up,radius)
  // Fit one stable horizontal envelope instead of pumping the zoom every
  // time the car goes end-on. Tilted overhead shots may need extra height.
  const tangent=zoom*Math.max(.255,2.62/Math.sqrt(radius*radius-2.62**2)/(a*width),
    (high-low)*.5/height)
  camera.fov=360/Math.PI*Math.atan(tangent)
  camera.position.set(d.x+radius*flat*Math.sin(orbit),.7+radius*up,d.z+radius*flat*Math.cos(orbit))
  camera.lookAt(d.x,.7,d.z)
  camera.setViewOffset(a,1,(.5-x)*a+(left+right)/(4*tangent),.5-y-(low+high)/(4*tangent),a,1)
}

// Intersect the camera arm with the circular snowbank and central tree.
// Ease back before the ray becomes tangent to avoid a pop on the inner bend.
function plazaArm(d,s,c,length){
  const along=d.x*s+d.z*c
  const side=Math.abs(d.x*c-d.z*s)
  length=Math.min(length,Math.sqrt(Math.max(0,42.25**2-side*side))-along)
  if(along>=0||side>=5)return length
  const clear=-along-Math.sqrt(Math.max(0,16-side*side))
  return mix(length,Math.min(clear,length),smooth(clamp(5-side,0,1)))
}

function roadArm(d,s,c,length,run){
  // Work along the ray so a wall can't push the camera past the driver.
  for(let i=0;i<3;i++){
    const p=run.track.locate(d.x+s*length,d.z+c*length,run.along)
    const excess=Math.abs(p.side)-(run.track.width-.15)
    if(excess<=.001)break
    const rate=Math.sign(p.side)*(s*Math.cos(p.h)+c*Math.sin(p.h))
    length=Math.max(.05,length-excess/Math.max(rate,.04))
  }
  return length
}

export function createCameraRig(camera,canvas){
  const reduce=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const near=camera.near
  const pointers=new Map()
  const {touchAction,cursor}=canvas.style
  let inSeat=false,view=0,spin=false,menu=true,photo=false,active=true,snap=true
  const frame={...garageWide}
  let heading=0,orbit=0,pitch=0,scale=1,azimuth=0,elevation=0,zoom=1,delay=0
  let arm=0,lift=0,lead=0,fov=0,clearance=1,lensFit=0
  function setSpin(value){
    if(spin===value)return
    spin=value
    rig.onSpinChange?.(value)
  }
  function cancel(){
    for(const id of pointers.keys()){
      if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
    }
    pointers.clear()
    canvas.style.cursor='grab'
  }
  function recenter(){
    orbit=wrap(orbit)
    azimuth=elevation=0
  }
  function reset(immediate=false){
    cancel();setSpin(false);recenter()
    zoom=1;delay=0
    if(immediate)snap=true
  }
  function rotate(amount){
    setSpin(false)
    azimuth+=amount
    delay=.68
  }
  function magnify(factor){
    zoom=menu||photo?clamp(zoom*factor,.5,1.46):clamp(zoom*factor,.84,1.28)
  }
  function down(e){
    if(!active||e.button!==0||pointers.size>=2)return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    canvas.style.cursor='grabbing'
    setSpin(false)
  }
  function move(e){
    const point=pointers.get(e.pointerId)
    if(!point)return
    if(pointers.size===2){
      const [a,b]=pointers.values(),other=point===a?b:a
      const before=Math.hypot(point.x-other.x,point.y-other.y)
      const after=Math.hypot(e.clientX-other.x,e.clientY-other.y)
      if(Math.min(before,after)>8)magnify(before/after)
    }else{
      const span=Math.max(240,Math.min(canvas.clientWidth,canvas.clientHeight*1.65))
      rotate((point.x-e.clientX)*tau/span)
      elevation=clamp(elevation+(e.clientY-point.y)*2.8/span,menu?-.199:-.29,menu?1.075:photo?1.22:.86)
    }
    point.x=e.clientX;point.y=e.clientY
  }
  function up(e){
    if(!pointers.delete(e.pointerId))return
    if(!pointers.size)canvas.style.cursor='grab'
  }
  function wheel(e){
    if(!active||e.ctrlKey||e.metaKey)return
    e.preventDefault()
    const unit=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1
    magnify(Math.exp(clamp(e.deltaY*unit*.0014,-.25,.25)))
  }
  function home(){if(active)reset()}
  const bindings={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,lostpointercapture:up,wheel,dblclick:home}
  canvas.style.touchAction='none'
  canvas.style.cursor='grab'
  for(const [event,handler] of Object.entries(bindings))canvas.addEventListener(event,handler,{passive:false})

  // State transitions reset only the orbit. Keep the selected driving view.
  function update(dt,{state,d,street,run,shake=0,time=0,framing,showcase=false,photo:still=false,reducedMotion=reduce?.matches}){
    const nextPhoto=still||state==='photo'
    active=state==='menu'||state==='ready'||state==='running'||nextPhoto
    const seat=!nextPhoto&&state!=='menu'&&view===1&&!(street&&run?.parking&&run.track.length-run.along<53)
    if(inSeat!==seat){inSeat=seat;snap=true}
    if(!active&&!snap)return
    if(menu!==(state==='menu')){
      menu=state==='menu'
      reset(true)
    }
    if(photo!==nextPhoto){
      photo=nextPhoto
      reset()
    }
    const v=Math.min(Math.abs(d.speed),45)
    if(spin)azimuth+=.29*dt
    // Keep the chosen angle while stopped. In motion, leave a short window
    // to look around after releasing, then swing back by the shortest arc.
    const returning=!menu&&!photo&&!pointers.size&&v>.5&&(delay-=dt)<=0
    if(returning)recenter()
    const instant=snap||reducedMotion
    const follow=instant?1:ease(dt,returning?6:pointers.size?42:14)
    orbit=mix(orbit,azimuth,follow)
    pitch=mix(pitch,elevation,follow)
    scale=mix(scale,zoom,instant?1:ease(dt,16))
    const tall=camera.aspect<=.8
    if(menu){
      const fallback=showcase?(tall?studioTall:studioWide):(tall?garageTall:garageWide)
      const blend=instant?1:ease(dt,9)
      for(const axis in frame){
        const target=showcase?fallback[axis]:framing?.[axis]??fallback[axis]
        frame[axis]=mix(frame[axis],target,blend)
      }
      camera.near=near
      showroom(camera,d,orbit,pitch,scale,frame)
      snap=false
      return
    }
    if(!photo&&camera.view?.enabled)camera.clearViewOffset()
    const stillCamera=photo||reducedMotion
    const velocity=stillCamera?0:v
    const turn=stillCamera?0:clamp((d.lateral||0)/17,-1,1)
    const accel=stillCamera?0:clamp((d.accel||0)/17,-1,1)
    const bump=stillCamera?0:shake*Math.sin(98*time)
    if(inSeat){
      // Offset from the centreline to the left seat. Look into a slide
      // without decoupling the driver's view from chassis rotation.
      const x=-.323+.038*turn,z=.08-.035*accel
      const c=Math.cos(d.yaw),s=Math.sin(d.yaw)
      camera.position.set(d.x+x*c+z*s,1.255+.22*bump,d.z-x*s+z*c)
      camera.rotation.set(-.056+.024*accel-clamp(pitch,-.24,.26),
        d.yaw+clamp(orbit,-1.16,1.16)+d.slip*.56,-turn*.033,'YXZ')
      camera.near=near
      camera.fov=clamp((tall?88:clamp(88-16*camera.aspect,52,76))+velocity*.31,52,102)*scale
      camera.updateProjectionMatrix()
      snap=false
      return
    }
    const exterior=view===0?0:view===1?3:view-1
    const target=d.yaw+(photo?0:d.slip*.6)
    heading+=wrap(target-heading)*(snap?1:ease(dt,9))
    const park=!photo&&street&&run.parking?1-smooth(clamp((run.track.length-run.along-30)/24,0,1)):0
    const free=photo?1:smooth(clamp(Math.hypot(wrap(orbit),pitch*3)/.68,0,1))
    const angle=heading+wrap(-heading)*park+orbit
    const s=Math.sin(angle),c=Math.cos(angle)
    const blend=instant?1:ease(dt,7.4)
    const distance=photo?7.25:[6.55+velocity*.044,5.34+velocity*.036,8.72+velocity*.05,4.2][exterior]
    const height=photo?1.93:[street?2.54+velocity*.028:3.12+velocity*.047,1.97+velocity*.021,3.91+velocity*.032,13.2][exterior]
    const ahead=photo?0:[street?4.6+velocity*.033:3,3.5,5.7,3.5][exterior]
    const lens=photo?41:[street?55:58,56,59,60][exterior]+velocity*(exterior===3 ? .13 : .33)
    arm=mix(arm,mix(distance+(tall?1.58:0),3.6,park),blend)
    lift=mix(lift,mix(height,tall?15:12,park),blend)
    lead=mix(lead,mix(ahead,clamp((d.z-22)*.4,-2.2,2.2),park),blend)
    fov=mix(fov,mix(lens+(tall?14:0),tall?71:60,park),blend)
    const radius=Math.hypot(arm,lift-.61)
    const tilt=clamp(Math.atan2(lift-.61,arm)+pitch,photo?-.025:.093,1.42)
    const length=radius*Math.cos(tilt)
    const limit=street?roadArm(d,s,c,length,run):plazaArm(d,s,c,length)
    const safe=clamp(limit/length,.01,1)
    clearance=Math.min(safe,mix(clearance,safe,instant?1:ease(dt,8)))
    // Lift into a bird's eye view as the camera retracts near a wall.
    const boom=length*clearance
    const y=.61+radius*Math.sin(tilt)+6.2*(1-clearance)+bump-.1*accel
    const look=lead*clearance**2*(1-free)
    const sway=turn*.5*(1-park)*(1-free)*clearance
    const px=d.x+boom*s,pz=d.z+boom*c
    const tx=d.x-look*s+sway*c,tz=d.z-look*c-sway*s,ty=.61*(1-park)
    camera.position.set(px,y,pz)
    camera.lookAt(tx,ty,tz)
    camera.rotateZ(-turn*.021*(1-park)*(1-free))
    // Cut away overhead decorations between high cameras and the roof.
    // Bound the clipping distance by the player's whole body envelope.
    const horizontal=Math.hypot(px-tx,pz-tz)
    const span=Math.hypot(horizontal,y-ty)
    const down=(y-ty)/span,flat=horizontal/span
    const bearing=Math.atan2(px-tx,pz-tz)
    const side=boom*Math.sin(bearing-angle),back=boom*Math.cos(bearing-angle)
    const depth=back*flat+(y-.7)*down
    const body=2.62*flat+.92*down
    camera.near=Math.max(near,Math.min((y-3.34)/Math.max(down,.01),depth-body-.2))

    // On a narrow display a sliding car can go from end-on to broadside
    // in a fraction of a second. Expand the lens quickly and relax slowly.
    const a=camera.aspect
    const {left,right,low,high}=silhouette(bearing-d.yaw,flat,down,depth,side,back*down-(y-.7)*flat)
    const fit=photo ? .5*Math.max((right-left)/(.9*a),(high-low)/.71):
      Math.max(Math.max(-left,right)/(.93*a),-low/(exterior===1 ? .87 : .78),high/.88)
    lensFit=Math.max(fit,mix(lensFit,fit,instant?1:ease(dt,4.6)))
    const tangent=Math.max(Math.tan(fov*Math.PI/360),lensFit)*scale
    camera.fov=360/Math.PI*Math.atan(tangent)
    if(photo)camera.setViewOffset(a,1,(left+right)/(4*tangent),.04-(low+high)/(4*tangent),a,1)
    else camera.updateProjectionMatrix()
    snap=false
  }
  const rig={
    update,reset,cancel,rotate,zoom:magnify,
    get view(){return views[view]},
    get spinning(){return spin},
    get inSeat(){return inSeat},
    cockpit(){reset(true);view=view===1?0:1;return views[view]},
    cycle(){reset(view===1||view===0);view=(view+1)%views.length;return views[view]},
    toggleSpin(){setSpin((menu||photo)&&!spin);return spin},
    dispose(){
      cancel();setSpin(false)
      Object.assign(canvas.style,{touchAction,cursor})
      for(const [event,handler] of Object.entries(bindings))canvas.removeEventListener(event,handler)
    }
  }
  return rig
}
