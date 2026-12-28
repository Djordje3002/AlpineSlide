import {clamp,wrap} from './routes.js'

const ease=(v,t,rate,dt)=>v+(t-v)*(1-Math.exp(-rate*dt))
const coast=(v,by)=>Math.sign(v)*Math.max(0,Math.abs(v)-by)
export function streetRun(track){
  return {track,stage:track,score:0,chain:0,multiplier:1,done:false,won:false,
    time:0,along:0,furthest:0,progress:0,cornerTime:0,corner:null,
    collected:new Set(),loose:0,drifting:false,bank:0,turnRate:0,kick:0,
    pos:track.at(0),invalid:0,hand:false}
}
export function recover(run,d){
  const s=clamp(run.along,0,run.track.length-1)
  const p=run.track.at(s)
  d.reset(p.x,p.z,-p.h)
  Object.assign(run,{pos:p,along:s,bank:0,kick:0,turnRate:0,hand:false,invalid:1,cornerTime:0,chain:0,multiplier:1})
  run.time+=2
}
export function driveStreet(run,d,dt,input,model){
  if(run.done)return
  const track=run.track,light=model==='E30'
  const turn=Number(!!input.right)-Number(!!input.left)
  const {gas,brake,handbrake:hand}=input
  run.time+=dt
  run.invalid=Math.max(0,run.invalid-dt)
  run.bank=Math.max(0,run.bank-dt)
  d.impact=0
  d.steer=ease(d.steer,turn,turn?(light?6.8:5.8):12,dt)
  const lock=Math.abs(d.steer)
  let v=d.speed
  if(brake&&v>0)v=coast(v,dt*14.6)
  else if(gas&&v<0)v=coast(v,dt*12)
  else if(gas&&!brake)v+=dt*(light?8.0:8.25)
  else if(brake&&!gas)v-=dt*5
  const drag=v<0?.092:light?.0053:.0048
  const scrub=lock*lock*Math.min(1,v*v/420)*4.35
  const resistance=.81+drag*v*v+scrub+(hand?7.4:0)+(gas||brake?0:1.45)
  d.speed=v=coast(v,dt*resistance)
  const abs=Math.abs(v),direction=Math.sign(v)
  const speed=clamp((v-7)/8,0,1)

  // The velocity bearing and the body heading diverge under rear-wheel slip.
  // A lever tap briefly unloads the rear axle. Lifting or countersteering
  // restores grip faster than keeping the throttle pinned.
  if(hand&&!run.hand&&v>6)run.kick=1
  run.hand=hand
  run.kick=Math.max(hand?.76:0,run.kick-dt*.79)
  const power=gas?clamp((v-13)/10,0,1)*clamp((lock-.69)/.31,0,1):0
  const slide=Math.max(run.kick,power*.67)*speed
  const targetSlip=d.steer*(.044+slide*(light?.63:.57))*speed
  let bearing=-d.yaw-d.slip
  d.slip=ease(d.slip,targetSlip,d.slip*turn<0?6.8:slide>.18?4.7:3.7,dt)

  // Steering ratio increases at low speed. Available front grip limits
  // rotation at high speed, so braking for a sharp turn matters.
  const yawLimit=Math.min(abs/(light?8.8:9.5),light?1.02:.97,(light?14.9:14.45)/Math.max(1,abs))
  const aim=d.steer*direction*Math.max(yawLimit,run.bank>0?.85:0)*(1+slide*.32)
  run.turnRate=ease(run.turnRate,aim,turn?8:13,dt)
  bearing+=dt*run.turnRate
  const error=wrap(run.pos.h-bearing)
  // Mild straight-line stabilisation for digital keys, never turn into a
  // corner automatically. Steering still determines the car's world path.
  if(!turn&&v>4&&!run.pos.k&&Math.abs(error)<.24)
    bearing+=error*(1-Math.exp(-3.6*dt))
  d.yaw=-bearing-d.slip
  d.x+=Math.sin(bearing)*v*dt;d.z-=Math.cos(bearing)*v*dt
  d.distance+=abs*dt
  const p=track.locate(d.x,d.z,run.along)
  const advance=p.along-run.along
  run.pos=p;run.along=p.along
  const side=Math.sign(p.side),extent=1+1.24*Math.abs(Math.sin(d.yaw+p.h))
  const edge=track.width+.72-extent
  if(Math.abs(p.side)>edge){
    p.side=side*edge
    d.x=p.x+Math.cos(p.h)*p.side;d.z=p.z+Math.sin(p.h)*p.side
    const into=side*v*Math.sin(bearing-p.h)
    if(into>0){
      if(!run.bank){
        d.impact=into
        d.speed*=1-clamp(into*.033,0,.62)
      }
      run.bank=.24;run.invalid=.64
      // Scrape along the bank and rebound slightly toward the clear lane.
      const facing=Math.cos(bearing-p.h)>=0?1:-1
      const tangent=p.h+(facing===1?0:Math.PI)
      // A bank slows the car but does not steer it around a bend.
      const deflect=wrap(tangent-bearing)
      bearing+=deflect*(d.impact>0?.58:0)
      if(Math.abs(deflect)>.13)d.speed=coast(d.speed,dt*19)
      else if(turn*side*direction<0)bearing+=deflect-side*direction*facing*.07
      if(turn*side*direction>=0)run.turnRate*=.32;d.slip*=.55;d.yaw=-bearing-d.slip
      d.speed=coast(d.speed,dt*13)
    }
  }
  d.vx=Math.sin(bearing)*d.speed;d.vz=-Math.cos(bearing)*d.speed
  const turnNow=track.turns.find(t=>p.along>=t.s-6&&p.along<=t.end+4)
  if(turnNow!==run.corner){run.cornerTime=0;run.corner=turnNow}
  const fresh=run.along>=run.furthest-.05&&advance>0
  run.furthest=Math.max(run.furthest,run.along)
  const angle=Math.abs(d.slip)
  run.drifting=fresh && d.speed>7 && angle>.19 && !run.invalid && !!turnNow && d.slip*turnNow.k>0
  if(run.drifting){
    run.loose=0;run.chain+=dt;run.cornerTime+=dt
    run.multiplier=Math.min(4,1+Math.floor(run.chain/.68))
    run.score+=advance*(4+angle*22)*run.multiplier
    if(run.cornerTime>=.27&&!run.collected.has(turnNow.index)){
      run.collected.add(turnNow.index)
      run.progress++;run.score+=250
    }
  }else{
    run.loose+=dt
    if(run.loose>.45||run.invalid){run.chain=0;run.multiplier=1;run.cornerTime=0}
  }
  if(run.along>=track.length){
    run.done=true
    run.won=run.progress>=track.goal
  }
}
