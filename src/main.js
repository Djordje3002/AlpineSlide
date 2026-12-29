import {reflectObjects,winterMirror} from './reflection.js'
import {createLens} from './lens.js'
import {itineraries,route,wrap,clamp} from './routes.js'
import {newTour,stepTour,needed,retry,HOLD,bay,gatesFor} from './precision.js'
import {roadView,followRoad} from './roadview.js'
import * as T from 'three'
import {createCar} from './car.js'
import {createDriver} from './drive.js'
import {createVillage} from './village.js'
import {createFestive} from './festive.js'
import {createSnow} from './snow.js'
import {atmosphere} from './sky.js'
import {soundEngine} from './audio.js'
import {stages,newRun,tick,inner,outer} from './events.js'

const $=id=>document.getElementById(id)
const fmt=n=>Math.floor(n).toLocaleString('en-US')
const pad=n=>String(n).padStart(2,'0')
const choose=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1,.095,340)
const canvas=$('scene')
let renderer
try{
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
}catch(e){
  choose('load','WebGL 2 is unavailable. Enable hardware acceleration and reload.')
  throw e
}
const lens=createLens(renderer),mirror=winterMirror(renderer)
const plaza=new T.Group(),holiday=new T.Group()
scene.add(plaza,holiday)
const sky=atmosphere(scene),village=createVillage(plaza),festive=createFestive(holiday),snow=createSnow(plaza)
let road
const zone=new T.Group()
for(const r of [inner,outer]){
  for(const [width,opacity] of [[.57,.21],[.16,.97]]){
    const line=new T.Mesh(new T.RingGeometry(r-width,r+width,180),new T.MeshBasicMaterial({color:0xffb11e,transparent:true,opacity,depthWrite:false}))
    line.rotation.x=-Math.PI/2;line.position.y=.015;zone.add(line)
  }
}
scene.add(zone)
const audio=soundEngine(), d=createDriver()
const cars=[['E30','BMW M3','1989','#ec3026'],['E34','BMW M5','1993','#238bd5']].map(([model,name,year,color])=>{
  const car=createCar(model,color)
  reflectObjects(car.group)
  scene.add(car.group)
  return {...car,model,name,year}
})
reflectObjects(holiday)
scene.children.filter(o=>o.isLight).forEach(reflectObjects)
const key='alpine-slide.v1'
let data={}
try{data=JSON.parse(localStorage.getItem(key))||{}}catch{}
let records=Array.from(stages,(_,i)=>Number(data.scores?.[i])||0)
let cleared=Array.from(stages,(_,i)=>!!data.cleared?.[i])
let level=stages[data.level]?Number(data.level):0, carIndex=data.car===1?1:0, sound=data.sound!==false
let street=data.mode!=='practice',course=itineraries[data.course]?Number(data.course):0
const scores=itineraries.map((_,i)=>Number(data.riverScores?.[i])||0)
const laps=itineraries.map((_,i)=>Number(data.riverTimes?.[i])||0)
function save(){
  try{localStorage.setItem(key,JSON.stringify({...data,scores:records,cleared,level,car:carIndex,sound,mode:street?"street":"practice",course,riverScores:scores,riverTimes:laps}))}catch{}
}
let car,run,state,angle=0,shake=0,time=0,acc=0,msgTime=0
let keys={},touches=new Map()
const panel=$('panel')
function clearKeys(){
  keys={};touches.clear()
  document.querySelectorAll('.down').forEach(b=>b.classList.remove('down'))
}
function switchCar(){
  car=cars[carIndex]
  cars.forEach(c=>c.group.visible=c===car)
  choose('model',car.name)
  choose('year',car.model+'  /  '+car.year)
  save()
}
function select(){
  $('roads').setAttribute('aria-pressed',street)
  $('square').setAttribute('aria-pressed',!street)
  document.body.toggleAttribute('data-street',street)
  choose('startText',street?'Start drive':'Start drift')
  if(street){
    const t=route(course)
    choose('level','Street '+pad(course+1)+' / 03'+(laps[course]?'   ✓  '+laps[course].toFixed(2)+' s':''))
    choose('stage',t.name)
    choose('goal',(t.length/1000).toFixed(2)+' km  ·  '+t.turns.length+' turns  ·  '+gatesFor(t).length+' drift gates  ·  Park')
    choose('best',fmt(scores[course]))
    save();return
  }
  const s=stages[level]
  choose('level','Challenge '+pad(level+1)+' / 05'+(cleared[level]?'   ✓ Cleared':''))
  choose('stage',s.name)
  choose('goal',s.objective+'  ·  '+s.time+'s')
  choose('best',fmt(records[level]))
  save()
}
function garage(){
  panel.close();clearKeys();state='menu';document.body.dataset.view='menu'
  plaza.visible=true;holiday.position.set(0,0,0)
  if(road)road.group.visible=false
  zone.visible=false;d.reset(4.3,14,.92);snow.reset()
  switchCar();select()
}
function flash(message,seconds=2,reward=false){
  $('call').toggleAttribute('data-reward',reward)
  choose('call',message);msgTime=seconds
}
function start(){
  panel.close();clearKeys();state='ready';document.body.dataset.view='play'
  $('rewind').hidden=$('angleMeter').hidden=true
  d.accel=d.lateral=d.yawRate=0
  audio.unlock();audio.sfx('go')
  garageCameraReset()
  zone.visible=!street&&level===3
  plaza.visible=!street
  if(street){
    if(road?.track.id!==course){
      road?.dispose()
      road=roadView(scene,route(course))
    }
    const track=road.track
    road.group.visible=true
    road.snow.reset()
    const park=track.at(6,-14)
    holiday.position.set(park.x,0,park.z)
    run=newTour(track)
    d.reset(2.6,0,0);run.pos=track.locate(d.x,d.z,0);angle=shake=acc=0
    choose('objective',track.name+'  ·  '+(track.length/1000).toFixed(2)+' km')
    flash('Slide through '+run.target+(run.target===1?' gate':' gates')+' · Park in the blue bay',3.4)
    hud();return
  }
  run=newRun(level);d.reset(0,22,0);snow.reset()
  angle=shake=acc=0
  choose('objective',run.stage.objective)
  flash(run.stage.tip,3.5)
  hud()
}
function overlay(kicker,title,content,cta,action,actions=true){
  clearKeys()
  choose('kicker',kicker);choose('heading',title)
  $('body').innerHTML=content
  choose('continue',cta)
  $('continue').onclick=action
  $('actions').hidden=!actions
  $('retry').hidden=state==='finished'&&!run.won
  panel.showModal()
}
function finishStreet(){
  const score=Math.floor(run.score)
  const record=!laps[course]||run.time<laps[course]
  scores[course]=Math.max(scores[course],score)
  if(run.won&&record)laps[course]=run.time
  save()
  const more=course<itineraries.length-1
  const body='<strong>'+fmt(score)+' pts</strong><div class="result"><b><em>'+run.hits+'/'+run.gates.length+
    '</em>Gates</b><b><em>'+run.perfect+'</em>Perfect</b><b><em>'+run.parkingQuality+'%</em>Parking</b></div>'+
    (run.stunt?'Slide parking bonus +1,500<br>':'')+run.time.toFixed(2)+' s · '+
    (run.won?(record?'Personal best':'Best '+laps[course].toFixed(2)+' s'):'Drift through '+run.target+' to qualify')
  audio.sfx(run.won?'finish':'fail')
  overlay(run.stage.name,run.won?(run.perfect===run.gates.length?'Perfect run':'Street cleared'):'Parked',body,run.won?(more?'Next street':'Back to garage'):'Try again',()=>{
    if(run.won){if(!more)return garage();course++;select()}
    start()
  })
  $('home').hidden=run.won&&!more
}
function finish(){
  state='finished'
  if(street)return finishStreet()
  const score=Math.floor(run.score),best=score>records[level]
  records[level]=Math.max(score,records[level])
  cleared[level] ||=run.won
  save()
  const more=level<stages.length-1
  const text=run.won?(cleared.every(Boolean)?'All five challenges cleared!':'Challenge cleared'):'Time’s up'
  const content='<strong>'+fmt(score)+' pts</strong>'+(best?'New personal best':'Best · '+fmt(records[level]))+'<p>'+run.stage.objective+'<br>'+progressText()+'</p>'
  audio.sfx(run.won?'finish':'fail')
  overlay(run.stage.name,text,content,run.won?(more?'Next challenge':'Back to garage'):'Try again',()=>{
    if(run.won){if(!more)return garage();level++;select()}
    start()
  })
  $('home').hidden=run.won&&!more
}
function pause(){
  if(!['running','ready'].includes(state))return
  const last=state
  state='paused';audio.update(0,d,false,false,car.model);$('home').hidden=false
  overlay(run.stage.name,'Paused',street?'Drift through '+run.target+' of '+run.gates.length+' gates, then stop in the blue bay.':run.stage.tip,'Resume',()=>{panel.close();state=last;audio.unlock()})
}
function instructions(){
  if(street)return overlay('Winter Drift Club','Street driving',
    '<p>Use <b>WASD</b> or arrows. Brake before a turn, steer in and tap <b>Space</b> or <b>Drift</b> to slide.</p><p>Keep right for oncoming traffic. Pass between the gold poles at 10° or more. For <b>Perfect</b>, stay centered at 18–49° above 40 km/h. Chain gates for bonus points.</p><p>At the end, align the whole car in the blue bay and hold the handbrake. Slide into place for a bonus.</p><p><b>G</b> retries a missed gate · <b>F</b> resets the car · <b>R</b> restarts · <b>Esc</b> pauses</p>',
    'Got it',()=>panel.close(),false)
  overlay('Winter Drift Club','How to drift',
  '<p>Hold <b>W</b> to accelerate and <b>A / D</b> to steer. Arrow keys work too. Use <b>S</b> to brake or reverse.</p><p>Tap <b>Space</b> for a tighter slide. On a phone, hold Gas and a direction together, then tap Drift.</p><p>Longer slides build a 4× multiplier. Avoid the tree and snowbanks. Beat the goal before time runs out.</p><p><b>Esc</b> pauses · <b>R</b> restarts</p>',
  'Got it',()=>panel.close(),false)
}
function soundIcon(){
  audio.enable(sound)
  $('sound').setAttribute('aria-label',sound?'Mute sound':'Enable sound')
  $('sound').querySelector('use').setAttribute('href',sound?'#vol':'#mute')
}
$('roads').onclick=()=>{street=true;select()}
$('square').onclick=()=>{street=false;select()}
function resetCar(){
  if(!street||state!=='running')return
  retry(run,d);angle=d.yaw;road.snow.reset();flash('Reset  ·  +2 s',1.25)
}
$('reset').onclick=resetCar
function retryGate(){
  if(!street||state!=='running'||!run.missed)return
  retry(run,d,run.missed);angle=d.yaw;road.snow.reset();flash('Retry gate  ·  +2 s',1.25)
}
$('rewind').onclick=retryGate
for(const dir of [-1,1]){
  $(dir>0?'next':'prev').onclick=()=>{if(street)course=(course+dir+itineraries.length)%itineraries.length;else level=(level+dir+stages.length)%stages.length;select();audio.unlock();audio.sfx('select')}
  $(dir>0?'carNext':'carPrev').onclick=()=>{carIndex=1-carIndex;switchCar();audio.unlock();audio.sfx('select')}
}
$('sound').onclick=()=>{sound=!sound;soundIcon();audio.unlock();audio.sfx('select');save()}
$('pause').onclick=pause;$('help').onclick=instructions
$('start').onclick=start;$('home').onclick=garage;$('retry').onclick=start
panel.oncancel=e=>{e.preventDefault();if(state==='finished')garage();else $('continue').click()}
const codes={KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'handbrake'}
window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||panel.open)return
  if(state==='menu'){
    if(e.repeat)return
    if(e.code==='Enter'&&document.activeElement.tagName!=='BUTTON')start()
    if(e.code==='ArrowRight'||e.code==='ArrowLeft')$(e.code==='ArrowRight'?'next':'prev').click()
    return
  }
  if(e.code in codes){e.preventDefault();keys[e.code]=true}
  if(!e.repeat){
    if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();pause()}
    if(e.code==='KeyR')start()
    if(e.code==='KeyF')resetCar()
    if(e.code==='KeyG')retryGate()
  }
})
window.addEventListener('keyup',e=>{delete keys[e.code]})
window.addEventListener('blur',()=>{clearKeys();pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
for(const b of document.querySelectorAll('[data-key]')){
  b.oncontextmenu=e=>e.preventDefault()
  b.onpointerdown=e=>{
    e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('down')
    touches.set(e.pointerId,b.dataset.key);audio.unlock()
  }
  b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>{
    touches.delete(e.pointerId)
    if(![...touches.values()].includes(b.dataset.key))b.classList.remove('down')
  }
}
function progressText(){
  const goal=run.stage.goal
  if(level===1||level===3)return (Math.floor((run.progress+1e-6)*10)/10).toFixed(1)+' / '+goal+' s'
  if(level===2)return Math.min(5,run.progress)+' / 5'+(run.won?'':run.side===1?'  ·  Go left':run.side===-1?'  ·  Go right':'')
  return fmt(run.progress)+' / '+fmt(goal)
}
function streetHUD(){
  const r=run.track
  // Preview the exit while there is still time to set up a linked turn.
  const lead=clamp(Math.abs(d.speed)*1.24,9,36)
  const next=r.turns.find(t=>t.end-Math.min(t.len*.51,lead)>run.along)
  const delta=next?Math.max(0,next.s-run.along):r.length-run.along-22
  const wrong=run.along< -8||Math.abs(wrap(d.yaw+d.slip+run.pos.h))>1.8
  const gate=run.gates.find(g=>!g.result&&g.s>=run.along)
  const target=gate&&gate.s-run.along<78&&next===gate.turn
  const direction=next?(next.k>0?'Right ↱':'↰ Left'):'Park'
  const speed=Math.max(0,d.speed)
  const brakeNow=next&&delta<58&&speed>Math.sqrt(13.8*next.rad+19*Math.max(0,delta-9))+.9
  const meter=$('angleMeter')
  const span=meter.querySelector('span')
  const degrees=Math.round(Math.abs(d.slip)*180/Math.PI)
  meter.hidden=!target&&!run.parking
  meter.classList.toggle('parking',run.parking)
  $('rewind').hidden=!run.missed||run.hits>=run.target&&(run.parking||run.along-run.missed.s>120)
  $('nav').toggleAttribute('data-active',!!next&&delta<22&&!wrong)
  $('nav').toggleAttribute('data-park',run.parking)
  if(run.parking){
    const p=run.park,dist=Math.abs(p.dz)
    const brake=speed*speed/34+speed*.24>dist-1
    const ready=p.inside&&p.aligned
    const guide=ready?(p.stopped?'Hold still':'Stop now'):
      p.dz< -1.8?'Reverse '+Math.round(dist)+' m':
      !p.aligned&&dist<8?'Straighten up':
      Math.abs(p.dx)>1.13?(p.dx<0?'Move right ↱':'↰ Move left'):
      'Park · '+Math.ceil(dist)+' m'
    choose('nav',brake&&speed>4?'Brake · '+Math.round(dist)+' m':guide)
    choose('angleText',ready?'Hold brake · '+Math.min(100,Math.round(run.parked/HOLD*100))+'%':'Blue parking bay')
    span.style.width=Math.min(100,100*run.parked/HOLD)+'%'
  }else{
    span.style.width=''
    choose('nav',wrong?'Wrong way · Reset':brakeNow?direction+' · Brake':target?
      direction+' · Gate '+Math.ceil(gate.s-run.along)+' m':
      next&&delta<6?direction:direction+'   '+Math.max(0,Math.round(delta))+' m')
    if(target){
      choose('angleText',degrees+'°  ·  '+(degrees>=18&&degrees<=49?'Hold the slide':degrees>49?'Countersteer':'Aim for 18–49°'))
      meter.querySelector('i').style.left=Math.min(99,degrees/60*100)+'%'
    }
  }
  const pct=Math.min(100,Math.max(0,run.along/r.length*100))
  const goals=run.hits>=run.target?'✓ '+run.hits+'/'+run.gates.length+' gates':run.hits+'/'+run.target+' needed'
  choose('progress',(run.parking?'Park':Math.floor(pct)+'%')+'  ·  '+goals)
  const bar=$('task').querySelector('i')
  bar.style.width=pct+'%';bar.style.background=run.hits>=run.target?'#72ffc8':''
  choose('clock',pad(Math.floor(run.time/60))+':'+pad(Math.floor(run.time%60))+'.'+Math.floor(run.time*10)%10)
  $('clock').style.color=''
  choose('combo',run.chain>.12?run.multiplier+'×  ·  '+Math.round(Math.abs(d.slip)*180/Math.PI)+'°  ·  '+run.chain.toFixed(1)+' s':'')
  road.drawMap($('map'),d,run)
}
function hud(){
  if(street)streetHUD()
  else{
  choose('progress',(run.won?'✓  ':'')+progressText())
  const bar=$('task').querySelector('i')
  bar.style.width=Math.min(100,100*run.progress/run.stage.goal)+'%'
  bar.style.background=run.won?'#72ffc8':''
  const t=Math.ceil(run.remaining)
  choose('clock',pad(Math.floor(t/60))+':'+pad(t%60))
  $('clock').style.color=t<=8?'#ff9b79':''
  }
  choose('score',fmt(run.score));choose('km',String(Math.round(Math.abs(d.speed)*3.6)))
  choose('gear',d.speed<-.1?'R':d.speed<.2?'N':d.speed>31?'5':d.speed>24?'4':d.speed>18?'3':d.speed>10?'2':'1')
  if(!street)choose('combo',run.chain>.2?run.multiplier+'×  ·  '+run.chain.toFixed(1)+' s'+(level===3&&run.zone?'  +':''):'')
  if(msgTime<=0)choose('call','')
}
// Reduce resolution in small steps on sustained GPU load. Ignore the
// first frames after a load or resize so shader compilation cannot trigger it.
let quality=1,frameSum=0,frameCount=0,warmup=45
let lastPresent=performance.now()
function adapt(){
  const present=performance.now()
  const dt=(present-lastPresent)/1000
  lastPresent=present
  if(warmup>0){warmup--;return}
  if(document.hidden||dt<=0||dt>.24)return
  frameSum+=dt
  if(++frameCount<90)return
  const mean=frameSum/frameCount
  frameSum=frameCount=0
  if(mean>.027&&quality>.68){
    quality=Math.max(.68,quality-.16)
    resize()
  }
}
function resize(){
  warmup=45
  const w=innerWidth,h=innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.8,Math.sqrt(2750000/(w*h)))*quality)
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
}
window.addEventListener('resize',resize)
function garageCameraReset(){camera.clearViewOffset();camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
function viewpoint(dt){
  const w=innerWidth,h=innerHeight,a=w/h,portrait=a<=.8
  if(state==='menu'){
    const radius=portrait?6.7/a:Math.max(6.2,(carIndex?12.4:11.85)/a)
    const orbit=Math.sin(time*.23)*.095
    camera.fov=portrait?51:43
    camera.position.set(d.x+radius*Math.sin(orbit),.83+radius*.205,d.z+radius*Math.cos(orbit))
    camera.lookAt(d.x,.73,d.z)
    camera.setViewOffset(w,h,portrait?0:-.175*w,portrait?.026*h:-.058*h,w,h)
  }else{
    const goal=d.yaw+d.slip*.6
    angle+=Math.atan2(Math.sin(goal-angle),Math.cos(goal-angle))*(1-Math.exp(-dt*9))
    if(street)return followRoad(camera,d,run,angle,portrait,shake*Math.sin(98*time))
    const s=Math.sin(angle),c=Math.cos(angle),v=Math.abs(d.speed)
    const dist=6.6+v*.049+(portrait?1:0)
    let x=d.x+dist*s,z=d.z+dist*c,r=Math.hypot(x,z)
    if(r>42.25){x*=42.25/r;z*=42.25/r}
    // Keep the tree out of the line of sight when exiting the inner bend.
    const dot=(d.x-x)**2+(d.z-z)**2
    const k=T.MathUtils.clamp(-(x*(d.x-x)+z*(d.z-z))/Math.max(.01,dot),0,1)
    const near=Math.hypot(x+k*(d.x-x),z+k*(d.z-z))
    // Shorten the boom along its ray until the entire camera-to-car
    // segment clears the tree. Look down farther when the boom retracts.
    if(near<4){
      const cut=Math.min(1,k+Math.sqrt((16-near*near)/Math.max(dot,.01)))
      x+=(d.x-x)*cut;z+=(d.z-z)*cut
    }
    const length=Math.hypot(x-d.x,z-d.z)
    const lift=Math.max(0,1-length/dist)
    const ahead=3*(1-lift)**2
    camera.position.set(x,3.12+v*.047+lift*5+shake*Math.sin(98*time),z)
    camera.lookAt(d.x-s*ahead,.58,d.z-c*ahead)
    camera.fov=(portrait?70:58)+v*.29
    camera.updateProjectionMatrix()
  }
}
let last=performance.now()
function frame(now){
  const dt=Math.min(.1,(now-last)/1000)
  time+=dt;last=now
  const input={}
  for(const code in keys)input[codes[code]]=true
  for(const key of touches.values())input[key]=true
  if(state==='ready'&&(input.gas||input.brake))state='running'
  if(state==='running'){
    acc+=dt;msgTime-=dt;shake*=Math.exp(-dt*9)
    while(acc>=1/120&&!run.done){
      const won=run.won,progress=run.progress
      acc-=1/120
      if(street){
        stepTour(run,d,1/120,input,car.model)
        if(d.impact>4){audio.sfx('hit');shake=.1;flash('Snowbank  ·  Steer away',1.1)}
        if(run.signal){
          const {name,points}=run.signal
          flash(name+(points?'  +'+fmt(points):''),1.5,!!points)
          audio.sfx(points?'goal':'fail')
        }else if(progress<run.progress&&!run.gates.some(g=>Math.abs(g.s-run.along)<32)){
          flash('Drift  +250',.82);audio.sfx('select')
        }
        continue
      }
      d.step(1/120,input,car.model);tick(run,d,1/120)
      if(d.impact>4){audio.sfx('hit');shake=.12;flash('Impact  ·  Chain reset',1)}
      if(run.won&&!won){audio.sfx('goal');flash('Goal reached  ·  Keep scoring!',2)}
      else if(level===2&&progress!==run.progress&&!run.won){audio.sfx('select');flash(run.side===1?'Switch left':'Switch right',1)}
    }
    hud()
    if(run.done)finish()
  }
  const moving=state==='running'
  const braking=!!(input.brake||input.handbrake)
  audio.update(dt,d,input.gas,moving,car.model)
  car.group.position.set(d.x,0,d.z);car.group.rotation.y=d.yaw
  car.update(moving||state==='menu'?dt:0,d.speed,d.steer,braking,d.slip,street&&state!=='menu'?d:undefined)
  const streetActive=street&&state!=='menu'
  const surface=streetActive?road.snow:snow
  surface.update(moving?dt:0,d,car.model,braking,streetActive?run:null)
  viewpoint(dt)
  if(streetActive){road.village(time,camera);road.updateTargets(run,time)}
  else village(time,camera)
  sky(time,canvas.height,camera);festive(time,camera)
  mirror(scene,camera,surface,quality>.7)
  renderer.render(scene,camera)
  lens(moving?Math.abs(d.speed):0)
  adapt()
  $('load').hidden=true
  requestAnimationFrame(frame)
}
soundIcon();resize();garage();requestAnimationFrame(frame)
