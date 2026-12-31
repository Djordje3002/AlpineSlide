import {tuning} from './tuning.js'
import {populate,advanceTraffic} from './traffic.js'
import {streetRun,driveStreet,recover} from './street.js'
import {wrap,clamp} from './routes.js'

// Course progress and the car's world position are independent. A slide only
// counts on a forward crossing of the gate plane, inside the striped poles.
export function gatesFor(track){
  const desired=[4,5,6][track.id]
  const candidates=track.turns.filter(t=>t.len>=29&&t.rad>=22)
  const pool=candidates.length>=desired?candidates:track.turns
  const selected=[]
  for(let i=0;i<desired;i++){
    const start=selected.length?selected.at(-1)+1:0
    const last=pool.length-desired+i
    const target=i===0?pool[0].s:track.length*(.07+i*.83/(desired-1))
    let best=start
    for(let j=start+1;j<=last;j++){
      if(Math.abs(pool[j].s-target)<Math.abs(pool[best].s-target))best=j
    }
    selected.push(best)
  }
  return selected.map((n,i)=>{
    const turn=pool[n],s=turn.s+Math.min(10,turn.len*.44)
    const side=(i===0?0:Math.sign(turn.k)*(.16+.15*track.id))
    return {s,side,turn,half:[4.8,4.4,4.05][track.id],p:track.at(s,side),index:i}
  })
}
export const bay={s:-22,x:2.6,halfWidth:2.42,halfLength:4.65}
export const needed=id=>id+1
export const HOLD=.72
export function newTour(track){
  const run=Object.assign(streetRun(track),{
    traffic:populate(track),trafficTime:0,contact:0,
    gates:gatesFor(track),target:needed(track.id),hits:0,perfect:0,streak:0,
    parked:0,parking:false,parkBonus:0,lastSlide:-Infinity,signal:null,
    parkingQuality:0,missed:null,stunt:false
  })
  advanceTraffic(run,{slip:0},0)
  return run
}
export function retry(run,d,gate=null){
  const s=gate?Math.max(0,gate.s-75):run.parking?run.track.length-94:Math.max(0,run.along)
  run.along=s
  recover(run,d)
  // Keep points already earned, but do not farm the approach on a retry.
  if(gate){gate.result=null;run.missed=null}
  run.parking=false;run.parked=0;run.lastSlide=-Infinity
  run.signal=null;run.streak=0;run.park=null;run.drifting=false;run.parkBonus=0
}
function award(run,g,d,model){
  g.time=run.time
  const angle=Math.abs(d.slip)
  const crossed=Math.abs(run.pos.side-g.side)
  const yaw=wrap(-d.yaw-run.pos.h)
  const reach=.97*Math.abs(Math.cos(yaw))+tuning(model).halfLength*Math.abs(Math.sin(yaw))
  const inside=crossed+reach<=g.half
  const clean=inside&&!run.invalid&&d.impact<1&&d.speed>=8&&d.slip*g.turn.k>0&&angle>=10*Math.PI/180
  const perfect=clean&&crossed<=1.65&&angle>=18*Math.PI/180&&angle<=49*Math.PI/180&&d.speed>=40/3.6
  if(clean){
    run.hits++
    if(perfect)run.perfect++
    run.streak++
    const points=(perfect?1500:600)+Math.min(3,run.streak-1)*250
    run.score+=points
    g.result=perfect?'perfect':'clean'
    run.signal={name:perfect?'Perfect gate':'Clean gate',points}
  }else{
    run.streak=0
    g.result='miss'
    run.missed=g
    run.signal={name:!inside?'Outside gate':run.invalid?'Contact':d.speed<8?'Too slow · 29 km/h min':
      angle<10*Math.PI/180?'Not enough angle · Tap drift':'Slide with the turn',points:0}
  }
}
export function parkingStatus(d,model){
  const dx=d.x-bay.x,dz=d.z+bay.s
  const c=Math.abs(Math.cos(d.yaw)),s=Math.abs(Math.sin(d.yaw))
  const half=tuning(model).halfLength
  const lateral=Math.abs(dx)+c*.97+s*half
  const along=Math.abs(dz)+s*.97+c*half
  const inside=lateral<=bay.halfWidth&&along<=bay.halfLength
  const aligned=s<.345
  const stopped=Math.abs(d.speed)<.34
  const quality=clamp(1-.28*Math.abs(dx)-.14*Math.abs(dz)-s*.83,0,1)
  return {dx,dz,inside,aligned,stopped,quality}
}
export function stepTour(run,d,dt,input,model){
  if(run.done)return
  const before=run.along,track=run.track
  run.signal=null
  if(run.parked>0&&input.brake)run.reverseDelay=.48
  driveStreet(run,d,dt,input,model)
  // Crossing the timing line is not a finish. Overshoots can reverse or
  // reset to the final approach without repeating the entire circuit.
  run.done=run.won=false
  if(advanceTraffic(run,d,dt))run.signal={name:"Traffic  ·  Keep right"}
  for(const g of run.gates){
    if(!g.result&&before<g.s&&run.along>=g.s)award(run,g,d,model)
  }
  run.parking=run.along>track.length-103
  if(!run.parking)return
  if(run.along>track.length+14){
    retry(run,d)
    run.signal={name:'Retry parking  ·  +2 s'}
    return
  }
  const park=parkingStatus(d,model)
  run.park=park
  if(Math.abs(d.slip)>.29&&d.speed>8&&!run.invalid&&Math.abs(park.dz)<23)run.lastSlide=run.time
  if(run.invalid)run.lastSlide=-Infinity
  run.parked=park.inside&&park.aligned&&park.stopped?run.parked+dt:0
  if(run.parked>=HOLD){
    run.stunt=run.time-run.lastSlide<3.25
    run.parkBonus=500+Math.round(park.quality*20)*50+(run.stunt?1500:0)
    run.parkingQuality=Math.round(park.quality*100)
    run.score+=run.parkBonus
    run.won=run.hits>=run.target
    run.done=true
  }
}
