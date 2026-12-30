import {tuning} from './tuning.js'
import {clamp,wrap} from './routes.js'

const ease=(v,t,rate,dt)=>v+(t-v)*(1-Math.exp(-rate*dt))
const coast=(v,by)=>Math.sign(v)*Math.max(0,Math.abs(v)-by)
export function streetRun(track){
  return {track,stage:track,score:0,chain:0,multiplier:1,done:false,won:false,
    time:0,along:0,furthest:0,progress:0,cornerTime:0,corner:null,
    collected:new Set(),loose:0,drifting:false,bank:0,turnRate:0,kick:0,
    pos:{...track.at(0),side:0},invalid:0,hand:false,throttle:0,pedal:0,reverseDelay:0,slipRate:0}
}
export function recover(run,d){
  const s=clamp(run.along,0,run.track.length-1)
  const p=run.track.at(s)
  p.side=0
  d.reset(p.x,p.z,-p.h)
  d.accel=d.lateral=d.yawRate=0
  Object.assign(run,{throttle:0,pedal:0,reverseDelay:0,slipRate:0,pos:p,along:s,bank:0,kick:0,turnRate:0,hand:false,invalid:1,cornerTime:0,chain:0,multiplier:1})
  run.time+=2
}
export function driveStreet(run,d,dt,input,model){
  if(run.done)return
  const track=run.track
  const {wheelbase,street}=tuning(model)
  const turn=input.turn??(Number(!!input.right)-Number(!!input.left))
  const {gas,brake,handbrake:hand}=input
  run.time+=dt
  run.invalid=Math.max(0,run.invalid-dt)
  run.bank=Math.max(0,run.bank-dt)
  const prevSpeed=d.speed,prevYaw=d.yaw
  if(run.time===dt)d.accel=d.lateral=d.yawRate=0
  d.impact=0

  // Progressive pedals and rack. Reverse engages after a short stop, so
  // braking into a parking bay doesn't instantly launch the car backwards.
  const rawSpeed=Math.abs(prevSpeed)
  const counter=turn*d.slip<-.08
  const rack=counter?12:turn?street.rack:11.5
  d.steer=ease(d.steer,turn,rack,dt)
  run.throttle=ease(run.throttle,gas&&!brake?Number(gas):0,gas?8:14,dt)
  run.pedal=ease(run.pedal,Number(brake||0),brake?12:17,dt)
  const lock=Math.abs(d.steer)
  let v=prevSpeed
  if(brake&&v>0)run.reverseDelay=.48
  else run.reverseDelay=brake?Math.max(0,run.reverseDelay-dt):0
  const stopping=(brake&&v>0)||(gas&&v<0)
  const traction=1-clamp(Math.abs(d.lateral||0)/23,0,.85)**2*.32
  if(stopping)v=coast(v,dt*(brake?15.8*run.pedal:12*Number(gas))*traction)
  else if(gas&&!brake)v+=dt*street.thrust*run.throttle
  else if(brake&&!gas&&!hand&&!run.reverseDelay)v-=dt*4.35*run.pedal
  const drag=v<0?.114:street.drag
  const scrub=lock*lock*Math.min(1,v*v/420)*3.65+Math.abs(d.slip)*1.95
  const resistance=.71+drag*v*v+scrub+(hand?9.6:0)+(gas||brake?0:1.34)
  d.speed=v=coast(v,dt*resistance)
  const abs=Math.abs(v),direction=Math.sign(v)
  const speed=clamp((v-6)/8,0,1)
  const steerLoad=clamp((lock-.58)/.42,0,1)
  const transfer=clamp(-(d.accel||0)/14,-.65,1)

  // The rear axle lets go under throttle, forward weight transfer, or a
  // handbrake impulse. Slip has its own angular inertia and damping.
  if(hand&&!run.hand&&v>6)run.kick=1
  run.hand=hand
  run.kick=Math.max(hand?.85:0,run.kick-dt*.88)
  const power=run.throttle*clamp((v-12)/10,0,1)*steerLoad
  const slide=Math.max(run.kick,power*.68)*speed
  const liftOff=Math.max(0,transfer-.25)*steerLoad*.125
  const targetSlip=d.steer*(.049+liftOff+slide*street.slip)*speed
  let bearing=-d.yaw-d.slip
  const response=abs<6?16:counter?13:slide>.28?10.8:8.4
  const damping=counter?1.03:slide>.2?.83:.97
  run.slipRate+=dt*((targetSlip-d.slip)*response*response-2*damping*response*run.slipRate)
  d.slip=clamp(d.slip+run.slipRate*dt,-.86,.86)
  if(abs<.15){run.slipRate=0;d.slip=0}

  // A bicycle model sets the low-speed turning radius. The friction
  // budget then caps path rotation at speed. Trail braking briefly
  // loads the front tyres, heavy braking saturates them.
  const rackAngle=street.lock*d.steer
  const load=1+transfer*.09-run.pedal*run.pedal*.16
  const lateralLimit=street.lateral*load*(1+slide*.25)
  const limit=Math.min(street.yaw,lateralLimit/Math.max(1,abs))
  const request=v*Math.tan(rackAngle)/wheelbase
  const aim=clamp(request,-limit*lock,limit*lock)
  const rate=counter?10.9:turn?street.rate:11
  run.turnRate=ease(run.turnRate,aim,rate,dt)
  if(rawSpeed<.1)run.turnRate=0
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
      // Dissipate normal velocity into the snowbank. A glancing
      // contact keeps tangential momentum and releases the steering.
      const facing=Math.cos(bearing-p.h)>=0?1:-1
      const tangent=p.h+(facing===1?0:Math.PI)
      const deflect=wrap(tangent-bearing)
      const away=turn*side*facing*direction<0
      if(d.impact>0){
        bearing+=deflect*.58
        run.slipRate*=.24
        d.slip*=.54
      }
      if(away){
        bearing+=deflect*(d.impact>0?.4:0)-side*direction*facing*dt*.98
      }else{
        run.turnRate*=.42
        d.speed=coast(d.speed,dt*(Math.abs(deflect)>.13?32:12))
      }
      d.yaw=-bearing-d.slip
    }
  }
  d.vx=Math.sin(bearing)*d.speed;d.vz=-Math.cos(bearing)*d.speed
  d.accel=ease(d.accel,clamp((d.speed-prevSpeed)/dt,-23,14),8.8,dt)
  d.lateral=ease(d.lateral,clamp(d.speed*run.turnRate,-22,22),8.2,dt)
  d.yawRate=ease(d.yawRate,clamp(wrap(d.yaw-prevYaw)/dt,-3.4,3.4),14,dt)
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
