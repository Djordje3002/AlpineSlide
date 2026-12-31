import {rival,recorder,readLap,sampleLap} from './rival.js'
import {createCockpit} from './cockpit.js'
import {createReplay} from './replay.js'
import {createController} from './controller.js'
import {fleet,finishes,preferences,routePreview,lighting} from './showroom.js'
import {createCameraRig} from './camera.js'
import {newCruise,stepCruise,resetCruise} from './cruise.js'
import {reflectObjects,winterMirror} from './reflection.js'
import {createLens} from './lens.js'
import {itineraries,route,wrap,clamp} from './routes.js'
import {newTour,stepTour,retry,HOLD,gatesFor} from './precision.js'
import {roadView} from './roadview.js'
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
const canvas=$('scene'),rig=createCameraRig(camera,canvas)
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
let road,cockpit
const zone=new T.Group()
for(const r of [inner,outer]){
  for(const [width,opacity] of [[.57,.21],[.16,.97]]){
    const line=new T.Mesh(new T.RingGeometry(r-width,r+width,180),new T.MeshBasicMaterial({color:0xffb11e,transparent:true,opacity,depthWrite:false}))
    line.rotation.x=-Math.PI/2;line.position.y=.015;zone.add(line)
  }
}
scene.add(zone)
const audio=soundEngine(), d=createDriver()
const key='alpine-slide.v1'
let data={}
try{data=JSON.parse(localStorage.getItem(key))||{}}catch{}
let {carIndex,paint,light}=preferences(data)
const profiles=['Auto','High','Eco']
let graphics=profiles.includes(data.graphics)?data.graphics:'Auto'
const cars=fleet.map((spec,i)=>{
  const car=createCar(spec.model,finishes[paint[i]][1])
  reflectObjects(car.group)
  scene.add(car.group)
  return {...car,...spec}
})
const showRival=rival(scene,cars)
let ghostOn=data.ghostOn!==false,lap,trace
function ghostLabel(){
  choose('ghost',ghostOn?'Ghost · On':'Ghost · Off')
  $('ghost').setAttribute('aria-pressed',ghostOn)
}
$('ghost').onclick=()=>{ghostOn=!ghostOn;ghostLabel();save()}
reflectObjects(holiday)
scene.children.filter(o=>o.isLight).forEach(reflectObjects)
let records=Array.from(stages,(_,i)=>Number(data.scores?.[i])||0)
let cleared=Array.from(stages,(_,i)=>!!data.cleared?.[i])
let level=stages[data.level]?Number(data.level):0, sound=data.sound!==false
let free=data.mode==='free',course=itineraries[data.course]?Number(data.course):0
let locationId=Number.isInteger(data.locationId)&&data.locationId>=0&&data.locationId<=itineraries.length?data.locationId:0
let street=free?locationId<itineraries.length:data.mode!=='practice'
const cruiseScores=Array.from({length:itineraries.length+1},(_,i)=>Number(data.cruiseScores?.[i])||0)
const activeCourse=()=>free?locationId:course
const scores=itineraries.map((_,i)=>Number(data.riverScores?.[i])||0)
const laps=itineraries.map((_,i)=>Number(data.riverTimes?.[i])||0)
function save(){
  try{localStorage.setItem(key,JSON.stringify({...data,scores:records,cleared,level,vehicle:cars[carIndex].model,
    paint:Object.fromEntries(fleet.map((c,i)=>[c.model,paint[i]])),light,sound,graphics,ghostOn,
    mode:free?'free':street?'street':'practice',course,locationId,cruiseScores,riverScores:scores,riverTimes:laps}))}catch{}
}
let car,run,state,shake=0,time=0,acc=0,msgTime=0
let keys={},touches=new Map()
const panel=$('panel')
function clearKeys(){
  rig.cancel();keys={};touches.clear()
  document.querySelectorAll('.down').forEach(b=>b.classList.remove('down'))
}
function applyLight(){
  sky.setLight(light.toLowerCase())
  choose('lightName',light)
  document.body.dataset.light=light.toLowerCase()
}
$('lighting').onclick=()=>{
  light=lighting[(lighting.indexOf(light)+1)%lighting.length]
  applyLight();save()
}
const swatches=finishes.map(([name,hex],i)=>{
  const button=document.createElement('button')
  button.title=name
  button.setAttribute('aria-label',name)
  button.style.setProperty('--paint',hex)
  button.onclick=()=>{
    paint[carIndex]=i;car.setPaint(hex);showPaint();save()
  }
  $('paints').append(button)
  return button
})
function showPaint(){
  swatches.forEach((b,i)=>b.setAttribute('aria-pressed',i===paint[carIndex]))
}
function switchCar(){
  car=cars[carIndex]
  cars.forEach(c=>c.group.visible=c===car)
  choose('model',car.name)
  choose('year',car.edition+'  /  '+car.year)
  showPaint()
  save()
}
function select(){
  $('roads').setAttribute('aria-pressed',street&&!free)
  $('square').setAttribute('aria-pressed',!street&&!free)
  $('free').setAttribute('aria-pressed',free)
  document.body.toggleAttribute('data-street',street)
  document.body.toggleAttribute('data-free',free)
  choose('startText',free?'Free ride':street?'Start drive':'Start drift')
  const t=street?route(activeCourse()):null
  routePreview($('outline'),t,!free)
  if(free){
    choose('level','Location '+pad(locationId+1)+' / '+pad(itineraries.length+1))
    choose('stage',t?.name||'Village square')
    choose('goal',t?'Unlimited laps  ·  Closed road':'Open snow  ·  No time limit')
    choose('best',fmt(cruiseScores[locationId]))
  }else if(street){
    choose('level','Street '+pad(course+1)+' / 03'+(laps[course]?'   ✓  '+laps[course].toFixed(2)+' s':''))
    choose('stage',t.name)
    choose('goal',(t.length/1000).toFixed(2)+' km  ·  '+t.turns.length+' turns  ·  '+gatesFor(t).length+' gates')
    choose('best',fmt(scores[course]))
  }else{
    const s=stages[level]
    choose('level','Challenge '+pad(level+1)+' / 05'+(cleared[level]?'   ✓ Cleared':''))
    choose('stage',s.name)
    choose('goal',s.objective+'  ·  '+s.time+'s')
    choose('best',fmt(records[level]))
  }
  save();layout()
}
function bankCruise(){
  if(!run?.free)return
  cruiseScores[locationId]=Math.max(cruiseScores[locationId],Math.floor(run.score))
  save()
}
function garage(){
  bankCruise();run=null;trace=lap=null;replay.clear()
  panel.close();clearKeys();state='menu';document.body.dataset.view='menu'
  plaza.visible=true;holiday.position.set(0,0,0)
  if(road)road.group.visible=false
  zone.visible=false;d.reset(4.3,14,Math.PI-.92);snow.reset();rig.reset(true)
  switchCar();select()
}
function flash(message,seconds=2,reward=false){
  $('call').toggleAttribute('data-reward',reward)
  choose('call',message);msgTime=seconds
}
function start(){
  bankCruise();trace=lap=null;replay.clear()
  panel.close();clearKeys();state='ready';document.body.dataset.view='play'
  $('rewind').hidden=$('angleMeter').hidden=true
  d.accel=d.lateral=d.yawRate=0
  audio.unlock();audio.sfx('go')
  rig.reset(true);choose('viewLabel','')
  $('gateDots').replaceChildren()
  zone.visible=!free&&!street&&level===3
  plaza.visible=!street
  if(street){
    if(road?.track.id!==activeCourse()){
      road?.dispose()
      road=roadView(scene,route(activeCourse()))
    }
    const track=road.track
    road.group.visible=true
    road.snow.reset()
    const park=track.at(6,-14)
    holiday.position.set(park.x,0,park.z)
    run=free?newCruise(track):newTour(track)
    d.reset(2.6,0,0);run.pos=track.locate(d.x,d.z,0);shake=acc=0
    if(!free){
      trace=recorder(car.model)
      try{lap=readLap(localStorage,course,laps[course])}catch{}
    }
    for(const g of run.gates){
      const tag=document.createElement('i')
      $('gateDots').append(tag)
    }
    trace?.record(run,d)
    choose('objective',track.name+'  ·  '+(track.length/1000).toFixed(2)+' km')
    if(free)flash('Free ride  ·  The road is yours',2.8)
    else flash('Slide through '+run.target+(run.target===1?' gate':' gates')+' · Park in the blue bay',3.4)
    hud();return
  }
  run=free?newCruise():newRun(level);d.reset(0,22,0);snow.reset()
  shake=acc=0
  choose('objective',free?run.stage.name:run.stage.objective)
  flash(free?'Free ride  ·  Hold gas and steer to slide':run.stage.tip,3.5)
  hud()
}
function overlay(kicker,title,content,cta,action,actions=true){
  clearKeys()
  choose('kicker',kicker);choose('heading',title)
  $('body').innerHTML=content
  choose('continue',cta)
  $('continue').onclick=action
  choose('graphics','Graphics · '+graphics)
  $('ghost').hidden=free||!street
  ghostLabel()
  $('photo').hidden=!actions
  $('actions').hidden=!actions
  $('retry').hidden=state==='finished'&&!run.won
  panel.showModal()
}
function finishStreet(){
  const score=Math.floor(run.score)
  const record=!laps[course]||run.time<laps[course]
  scores[course]=Math.max(scores[course],score)
  let stored=false
  if(run.won&&record){
    laps[course]=run.time
    try{stored=trace.save(localStorage,course,run)}catch{}
  }
  save()
  const more=course<itineraries.length-1
  const body='<strong>'+fmt(score)+' pts</strong><div class="result"><b><em>'+run.hits+'/'+run.gates.length+
    '</em>Gates</b><b><em>'+run.perfect+'</em>Perfect</b><b><em>'+run.parkingQuality+'%</em>Parking</b></div>'+
    (run.stunt?'Slide parking bonus +1,500<br>':'')+run.time.toFixed(2)+' s · '+
    (run.won?(record?'Personal best':'Best '+laps[course].toFixed(2)+' s'):'Drift through '+run.target+' to qualify')+(stored?'<br>Ghost saved for this street':'')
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
  bankCruise()
  state='paused';audio.update(0,d,false,false,car.model);$('home').hidden=false
  overlay(run.stage.name,'Paused',free?
    fmt(run.score)+' pts · '+(d.distance/1000).toFixed(2)+' km<br>Longest slide '+run.bestChain.toFixed(1)+' s':street?'Drift through '+run.target+' of '+run.gates.length+' gates, then stop in the blue bay.':run.stage.tip,'Resume',()=>{panel.close();state=last;audio.unlock()})
}
function instructions(){
  const views='<p>Drag to orbit, pinch or scroll to zoom. <b>B</b> toggles the cockpit. <b>C</b> cycles views, <b>V</b> centers it and <b>H</b> opens photo mode. Use Pause for photos and a slow-motion replay of your last 12 seconds. On a gamepad, use the sticks to steer and look, triggers for pedals, A to drift and Y for views.</p>'
  if(free)return overlay('Free ride','Explore the village',
    '<p>Drive with <b>WASD</b> or the arrows. Hold gas, steer and tap <b>Space</b> to drift. Take as many laps as you like. Pause to check your longest slide or return to the garage.</p>'+views,'Got it',()=>panel.close(),false)
  if(street)return overlay('Winter Drift Club','Street driving',
    '<p>Use <b>WASD</b> or arrows. Brake before a turn, steer in and tap <b>Space</b> or <b>Drift</b> to slide.</p><p>The cyan car is your fastest qualifying run. Toggle it in Pause. Keep right for oncoming traffic. Pass between the gold poles at 10° or more. For <b>Perfect</b>, stay centered at 18–49° above 40 km/h. Chain gates for bonus points.</p><p>At the end, align the whole car in the blue bay and hold the handbrake. Slide into place for a bonus.</p><p><b>G</b> retries a missed gate · <b>F</b> resets the car · <b>R</b> restarts · <b>Esc</b> pauses</p>'+views,
    'Got it',()=>panel.close(),false)
  overlay('Winter Drift Club','How to drift',
  '<p>Hold <b>W</b> to accelerate and <b>A / D</b> to steer. Arrow keys work too. Use <b>S</b> to brake or reverse.</p><p>Tap <b>Space</b> for a tighter slide. On a phone, hold Gas and a direction together, then tap Drift.</p><p>Longer slides build a 4× multiplier. Avoid the tree and snowbanks. Beat the goal before time runs out.</p><p><b>Esc</b> pauses · <b>R</b> restarts</p>'+views,
  'Got it',()=>panel.close(),false)
}
function soundIcon(){
  audio.enable(sound)
  $('sound').setAttribute('aria-label',sound?'Mute sound':'Enable sound')
  $('sound').querySelector('use').setAttribute('href',sound?'#vol':'#mute')
}
$('roads').onclick=()=>{free=false;street=true;select()}
$('square').onclick=()=>{free=false;street=false;select()}
$('free').onclick=()=>{free=true;street=locationId<itineraries.length;select()}
function resetCar(){
  if(state!=='running')return
  if(free){
    replay.clear()
    resetCruise(run,d);rig.reset(true);(street?road.snow:snow).reset()
    flash('Car reset',1);return
  }
  if(!street)return
  replay.clear();retry(run,d);rig.reset(true);road.snow.reset();flash('Reset  ·  +2 s',1.25)
}
$('reset').onclick=resetCar
function retryGate(){
  if(!street||state!=='running'||!run.missed)return
  replay.clear();retry(run,d,run.missed);rig.reset(true);road.snow.reset();flash('Retry gate  ·  +2 s',1.25)
}
$('rewind').onclick=retryGate
for(const dir of [-1,1]){
  $(dir>0?'next':'prev').onclick=()=>{
    if(free){
      locationId=(locationId+dir+itineraries.length+1)%(itineraries.length+1)
      street=locationId<itineraries.length
    }else if(street)course=(course+dir+itineraries.length)%itineraries.length
    else level=(level+dir+stages.length)%stages.length
    select();audio.unlock();audio.sfx('select')
  }
  $(dir>0?'carNext':'carPrev').onclick=()=>{carIndex=(carIndex+cars.length+dir)%cars.length;switchCar();audio.unlock();audio.sfx('select')}
}
$('sound').onclick=()=>{sound=!sound;soundIcon();audio.unlock();audio.sfx('select');save()}
$('pause').onclick=pause;$('help').onclick=instructions
$('start').onclick=start;$('home').onclick=garage;$('retry').onclick=start
panel.oncancel=e=>{e.preventDefault();if(state==='finished')garage();else $('continue').click()}
const replay=createReplay(),rates=[1,.5,.25]
let rate=0
$('rate').onclick=()=>{
  rate=(rate+1)%rates.length
  choose('rate',rates[rate]+'×')
}
$('replay').onclick=()=>replay.toggle()
$('scrub').oninput=()=>replay.seek(Number($('scrub').value))
function playback(dt){
  if(!studio||$('timeline').hidden)return
  replay.advance(dt*rates[rate])
  $('scrub').value=replay.elapsed
  const behind=replay.duration-replay.elapsed
  choose('offset',behind<.001?'0.0 s':'−'+behind.toFixed(1)+' s')
  choose('replay',replay.playing?'Pause':behind<.001?'Replay':'Play')
  if(behind>=.001)return replay.sample()
}
const looks=['Original','Amber','Glacier','Mono']
let look=0
$('look').onclick=()=>{look=(look+1)%looks.length;choose('look',looks[look])}
let studio=false,saveFrame=false,viewTime=0
function cycleView(e){
  choose('viewLabel',e?.code==='KeyB'?rig.cockpit():rig.cycle())
  viewTime=1.4
}
$('view').onclick=cycleView
rig.onSpinChange=active=>{
  for(const id of ['spin','rotatePhoto'])$(id).setAttribute('aria-pressed',active)
}
$('spin').onclick=$('rotatePhoto').onclick=()=>rig.toggleSpin()
$('center').onclick=()=>rig.reset()
$('zoomIn').onclick=()=>rig.zoom(.84)
$('zoomOut').onclick=()=>rig.zoom(1/.84)
function photoMode(){
  if(!studio){
    if(state!=='menu'&&state!=='paused')pause()
    panel.close()
    clearKeys()
    studio=true
    document.body.dataset.view='studio'
    $('studio').hidden=false
    $('timeline').hidden=state==='menu'||replay.duration<.2
    replay.seek(replay.duration)
    $('scrub').max=replay.duration
    choose('photoStatus','')
    $('closePhoto').focus()
  }else{
    studio=saveFrame=false
    $('studio').hidden=true
    document.body.dataset.view=state==='menu'?'menu':'play'
    rig.reset()
    if(state==='paused'||state==='finished')panel.showModal()
    else{layout();$('inspect').focus()}
  }
}
$('photo').onclick=$('inspect').onclick=$('closePhoto').onclick=photoMode
$('capture').onclick=()=>{saveFrame=true}
function capture(){
  saveFrame=false
  const file='Alpine-Slide-'+car.model+'-'+light+'.png'
  // Read in the same frame as the last WebGL draw. Leave preserveDrawingBuffer off.
  try{
    canvas.toBlob(blob=>{
      if(!blob){choose('photoStatus','Photo unavailable');return}
      const link=document.createElement('a')
      link.href=URL.createObjectURL(blob);link.download=file
      document.body.append(link);link.click();link.remove()
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
      choose('photoStatus',file)
    },'image/png')
  }catch{choose('photoStatus','Photo unavailable')}
}
const readController=createController()
function gamepad(input,dt){
  let pads
  try{pads=globalThis.navigator?.getGamepads?.()}catch{return}
  const a=readController(pads,input)
  if(a.lost){pause();return}
  if(document.hidden)return
  if(panel.open){
    if(a.cancel&&state!=='menu'&&!$('home').hidden)garage()
    else if(a.confirm||a.pause||a.cancel)$('continue').click()
    else if(a.camera&&state==='paused')photoMode()
    return
  }
  if(a.look)rig.rotate(a.look*dt*3.2)
  if(a.center)rig.reset()
  if(studio){
    if(a.cancel||a.pause)photoMode()
    if(a.confirm)saveFrame=true
  }else if(state==='menu'){
    if(a.prev||a.next)$(a.prev?'carPrev':'carNext').click()
    if(a.left||a.right)$(a.left?'prev':'next').click()
    if(a.camera)photoMode()
    else if(a.confirm||a.pause)start()
  }else if(a.pause)pause()
  else if(a.camera)cycleView()
  else if(a.reset)resetCar()
}
const codes={KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'handbrake'}
window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||panel.open)return
  if(!e.repeat){
    if(e.code==='KeyH'||(studio&&e.code==='Escape')){e.preventDefault();photoMode();return}
    if(e.code==='KeyV')rig.reset()
    if(e.code==='KeyT'&&(state==='menu'||studio))rig.toggleSpin()
    if(e.code==='KeyL'&&state==='menu'&&!studio)$('lighting').click()
    if((e.code==='KeyC'||e.code==='KeyB')&&state!=='menu'&&!studio)cycleView(e)
  }
  if(studio||state==='menu'){
    if(e.repeat)return
    if(e.code==='KeyQ'||e.code==='KeyE')rig.rotate((e.code==='KeyQ'?-1:1)*Math.PI/4)
    if(e.code==='Equal'||e.code==='Minus')rig.zoom(e.code==='Equal'?.84:1/.84)
    if(studio)return
    if(e.code==='KeyA'||e.code==='KeyD')$(e.code==='KeyA'?'carPrev':'carNext').click()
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
  for(const g of run.gates){
    const tag=$('gateDots').children[g.index],status=g.result||'pending'
    if(tag.dataset.status!==status)tag.dataset.status=status
  }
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
      const dist=gate.s-run.along
      const side=run.pos.side-gate.side
      const alert=dist<=Math.max(10,speed*.72)
      const lined=Math.abs(side)<=1.65&&d.slip*gate.turn.k>0&&degrees>=18&&degrees<=49&&speed>=40/3.6&&!run.invalid
      const hint=lined?'Hold the slide':degrees>49?'Countersteer':
        Math.abs(side)>1.65?(side>0?'Move left':'Move right'):
        speed<40/3.6?'Aim for 40 km/h':alert?'Tap drift':'Aim for 18–49°'
      meter.dataset.cue=lined?'ready':alert?'now':'aim'
      choose('angleText',degrees+'°  ·  '+hint)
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
  road.drawMap($('map'),d,run,lap&&ghostOn?sampleLap(lap,run.time):null)
}
function hud(){
  if(free){
    choose('progress',(d.distance/1000).toFixed(2)+' km  ·  '+run.bestChain.toFixed(1)+' s best')
    choose('clock',pad(Math.floor(run.time/60))+':'+pad(Math.floor(run.time%60)))
    $('clock').style.color=''
    choose('combo',run.chain>.12?run.multiplier+'×  ·  '+Math.round(Math.abs(d.slip)*180/Math.PI)+'°  ·  '+run.chain.toFixed(1)+' s':'')
    if(street)road.drawMap($('map'),d,run)
  }else if(street)streetHUD()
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
  if(!street&&!free)choose('combo',run.chain>.2?run.multiplier+'×  ·  '+run.chain.toFixed(1)+' s'+(level===3&&run.zone?'  +':''):'')
  if(msgTime<=0)choose('call','')
}
// Reduce resolution in small steps on sustained GPU load. Ignore the
// first frames after a load or resize so shader compilation cannot trigger it.
let quality=1,frameSum=0,frameCount=0,warmup=45
$('graphics').onclick=()=>{
  graphics=profiles[(profiles.indexOf(graphics)+1)%profiles.length]
  choose('graphics','Graphics · '+graphics)
  quality=1
  resize();save()
}
let lastPresent=performance.now()
function adapt(){
  const present=performance.now()
  const dt=(present-lastPresent)/1000
  lastPresent=present
  if(graphics!=='Auto'||studio||panel.open)return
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
  warmup=45;frameSum=frameCount=0
  const w=innerWidth,h=innerHeight
  const high=graphics==='High',eco=graphics==='Eco'
  const budget=high?4400000:eco?1100000:2750000
  const ratio=high?Math.max(1.25,devicePixelRatio):devicePixelRatio
  renderer.setPixelRatio(Math.min(ratio,high?2:eco?1:1.8,Math.sqrt(budget/(w*h)))*quality)
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();layout()
}
window.addEventListener('resize',resize)
let framing
function layout(){
  if(state!=='menu'||studio)return
  const portrait=innerWidth/innerHeight<=.8
  const event=$('event').getBoundingClientRect()
  document.body.style.setProperty('--events',(innerHeight-event.top)+'px')
  const top=$('garage').getBoundingClientRect().top/innerHeight
  const bottom=document.querySelector('h1').getBoundingClientRect().bottom/innerHeight
  const left=event.right/innerWidth
  const x=Math.max(.68,(1+left)/2)
  framing=portrait?{x:.5,y:(bottom+top)/2,width:.91,height:Math.max(.14,Math.min(.32,top-bottom-.024))}:
    {x,y:Math.min(.51,(top+.20)/2),width:Math.min(.55,1-left-.064),height:Math.max(.27,Math.min(.55,top-.18))}
}
function viewpoint(dt,driver,event){
  rig.update(dt,{state:studio&&state!=='menu'?'photo':state,d:driver,street,run:event,shake,time,
    framing:studio?undefined:framing,showcase:studio&&state==='menu'})
}
let heldBrake=false,last=performance.now()
function frame(now){
  const dt=clamp((now-last)/1000,0,.1)
  if(!studio&&state!=='paused'&&state!=='finished')time+=dt
  last=now
  if(viewTime>0&&(viewTime-=dt)<=0)choose('viewLabel','')
  const input={}
  for(const code in keys)input[codes[code]]=true
  for(const key of touches.values())input[key]=true
  gamepad(input,dt)
  if(state==='ready'&&(input.gas||input.brake))state='running'
  if(state==='running'){
    acc+=dt;msgTime-=dt;shake*=Math.exp(-dt*9)
    while(acc>=1/120&&!run.done){
      const won=run.won,progress=run.progress
      acc-=1/120
      if(free){
        stepCruise(run,d,1/120,input,car.model)
        if(d.impact>4){audio.sfx('hit');shake=.1;flash('Impact  ·  Chain reset',1)}
        continue
      }
      if(street){
        stepTour(run,d,1/120,input,car.model)
        trace.record(run,d)
        if(d.impact>4){audio.sfx('hit');shake=.1;flash('Snowbank  ·  Steer away',1.1)}
        if(run.signal){
          const {name,points}=run.signal
          const g=run.gates.find(g=>g.time===run.time)
          const best=g&&lap?.splits[g.index]
          const diff=run.time-best
          const split=ghostOn&&best?'  ·  '+(diff<0?'−':'+')+Math.abs(diff).toFixed(2)+' s':''
          flash(name+(points?'  +'+fmt(points):'')+split,1.7,!!points)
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
  const review=playback(dt)
  const driver=review?.d??d,event=review?.run??run,clock=review?.time??time
  const moving=state==='running'
  const braking=state==='paused'?heldBrake:!!(input.brake||input.handbrake)
  heldBrake=braking
  audio.update(dt,d,input.gas,moving,car.model)
  const streetActive=street&&state!=='menu'
  const surface=streetActive?road.snow:snow
  const brake=review?.brake??braking
  car.group.position.set(driver.x,0,driver.z);car.group.rotation.y=driver.yaw
  car.update(!studio&&(moving||state==='menu')?dt:0,driver.speed,driver.steer,brake,driver.slip,
    streetActive?driver:undefined,review?.pose)
  if(moving)replay.record(time,d,run,braking,car.pose())
  surface.update(moving?dt:0,driver,car.model,brake,streetActive?event:null,review?.time)
  viewpoint(dt,driver,event)
  showRival(!studio&&ghostOn&&streetActive&&!free?lap:null,run?.time,driver)
  car.group.visible=!rig.inSeat
  if(document.body.hasAttribute('data-seat')!==rig.inSeat)document.body.toggleAttribute('data-seat',rig.inSeat)
  if(streetActive){road.village(clock,camera);road.updateTargets(event,clock)}
  else village(clock,camera)
  sky(clock,canvas.height,camera);festive(clock,camera)
  mirror(scene,camera,surface,graphics!=='Eco'&&quality>.7,graphics==='High')
  renderer.render(scene,camera)
  lens(moving?Math.abs(d.speed):0,studio?look:0,studio?Number($('exposure').value)||0:0)
  if(rig.inSeat){
    cockpit??=createCockpit(renderer)
    cockpit(scene,driver,car.model,finishes[paint[carIndex]][1],audio.rpm,
      event.throttle??input.gas,clock,surface,graphics==='Eco')
  }
  if(saveFrame)capture()
  adapt()
  $('load').hidden=true
  requestAnimationFrame(frame)
}
soundIcon();applyLight();resize();garage()
document.fonts?.ready.then(layout)
window.addEventListener('pagehide',bankCruise)
requestAnimationFrame(frame)
