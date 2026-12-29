import {clamp} from './routes.js'

// Continuous opposing lane. A shared distance clock keeps spacing even when
// a player stops, reverses or retries a gate. No spawns in the camera view.
export function populate(track){
  const count=Math.round(track.length/106)
  return Array.from({length:count},(_,i)=>({
    id:i,origin:66+i*track.length/count+13*Math.sin(i*2.4),
    side:-track.width*.55,s:0,swerve:0
  }))
}
function taper(distance,inner,range){
  const u=clamp((distance-inner)/range,0,1)
  return 1-u*u*(3-2*u)
}
export function advanceTraffic(r,d,dt){
  const {length:L,width:w}=r.track
  r.trafficTime+=dt
  r.contact=Math.max(0,r.contact-dt)
  let hit=false
  for(const car of r.traffic){
    const t=r.trafficTime
    const s=car.s=((car.origin-t*10.8+5*Math.sin(t*.31+car.id*2))%L+L)%L
    const ds=s-r.along-Math.round((s-r.along)/L)*L
    let pull=0
    for(const g of r.gates)pull=Math.max(pull,taper(Math.abs(g.s-s),7,23))
    // Drivers yield in advance to a wide line or a sliding rear axle.
    const wide=clamp((1.7-r.pos.side)*.43+Math.abs(d.slip)*1.35,0,1)
    const aim=wide*taper(Math.abs(ds),14,44)
    car.swerve+=clamp(aim-car.swerve,-dt*.65,dt*1.6)
    car.side=-w*.55-(w*.45-.94)*Math.max(pull,car.swerve)
    if(Math.abs(ds)>5)continue
    const angle=d.yaw+r.pos.h,c=Math.abs(Math.cos(angle)),a=Math.abs(Math.sin(angle))
    if(Math.abs(ds)>2.16+2.24*c+.92*a)continue
    const edge=car.side+.88+.91*c+2.18*a
    if(r.pos.side>=edge)continue
    // Brush the car toward the clear lane once. Let it separate immediately
    // instead of locking both vehicles together in a head-on impact.
    const offset=edge-r.pos.side
    d.x+=offset*Math.cos(r.pos.h);d.z+=offset*Math.sin(r.pos.h)
    r.pos.side=edge
    if(!r.contact){
      d.speed*=.65;d.slip*=.58;r.turnRate*=.53;r.slipRate=0
      r.contact=.65;r.invalid=.64;r.streak=0;r.chain=0;r.multiplier=1
      hit=true
    }
  }
  return hit
}
