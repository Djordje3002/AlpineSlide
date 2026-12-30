import {test} from 'node:test'
import assert from 'node:assert/strict'
import {route,wrap} from '../src/routes.js'
import {newTour,stepTour,parkingStatus,retry,bay} from '../src/precision.js'
import {createDriver} from '../src/drive.js'

const dt=1/120
// Digital inputs only. Read the turn ahead, line up the approach, then
// steer and briefly release the rear axle on the way to each gate.
function precisionPilot(run,d){
 const {track:r,along:s}=run
 const t=r.turns.find(t=>t.end>s),dist=(t?.s??r.length)-s
 const v=Math.abs(d.speed)
 const p=r.at(s+Math.min(5,v*.17))
 const gate=run.gates.find(g=>g.s>s)
 const gDist=gate?gate.s-s:Infinity
 const parkDist=r.length-22-s
 const park=parkDist<92
 if(parkDist<1&&v<.4)return {handbrake:true}
 const side=park?2.6:gDist<55?gate.side:0
 const err=wrap(p.h+d.yaw+d.slip)-(run.pos.side-side)*.054
 let turn=Math.abs(err)>(park?.025:.083)?Math.sign(err):Math.sign(p.k)
 let target=32
 for(const ahead of r.turns)if(ahead.end>s&&ahead.s<s+90)
    target=Math.min(target,Math.sqrt(12*ahead.rad+2*8*Math.max(0,ahead.s-s-4)))
 if(park)target=Math.min(target,Math.sqrt(2*12.5*Math.max(0,parkDist-.9)))
 if(gDist<9)turn=Math.sign(gate.turn.k)
 const brake=v>target+(park?.12:1.7)||parkDist<.4
 const handbrake=gDist<9&&gDist>6||!!t&&turn===Math.sign(t.k)&&dist<.8&&dist>-2.8&&v>14
 return {left:turn<0,right:turn>0,brake,handbrake,gas:!brake&&(v<target||dist<1&&dist>-13)}
}
for(const model of ['W201','E30','E34'])for(const id of [0,1,2]){
  const track=route(id)
  test(model+' full gate and parking tour · '+track.name,()=>{
    const d=createDriver(),r=newTour(track)
    d.reset(2.6,0,0);r.pos=track.locate(d.x,d.z,0)
    let input
    for(let tick=0;tick<180*120&&!r.done;tick++){
      if(tick%10===0)input=precisionPilot(r,d)
      stepTour(r,d,dt,input,model)
      assert.ok(Number.isFinite(d.lateral+d.accel+d.yawRate))
    }
    assert.ok(r.won&&r.parked>=.72)
    assert.equal(r.gates.length,4+id)
    assert.ok(r.hits>=r.target&&r.perfect>=1)
    assert.equal(r.gates.filter(g=>g.result==='perfect').length,r.perfect)
    assert.ok(r.parkBonus>=500)
  })
}
test('A fast straight crossing misses. A reset restores that gate and charges time.',()=>{
  const r=newTour(route(0)),g=r.gates[0],d=createDriver()
  r.along=r.furthest=g.s-.04
  const p=r.track.at(r.along);d.reset(p.x,p.z,-p.h);d.speed=17
  r.pos=r.track.locate(d.x,d.z,r.along)
  stepTour(r,d,dt,{},'E30')
  assert.equal(g.result,'miss');assert.equal(r.hits,0)
  retry(r,d,g)
  assert.equal(g.result,null);assert.equal(r.time,dt+2);assert.equal(d.speed,0)
})
test('Both bumpers must fit. A sideways or rolling car cannot finish.',()=>{
  const d=createDriver()
  d.reset(bay.x,-bay.s,Math.PI/2);assert.ok(!parkingStatus(d,'E34').aligned)
  d.reset(bay.x,-bay.s+3,0);assert.ok(!parkingStatus(d,'E34').inside)
  d.reset(bay.x,-bay.s,0);d.speed=2
  assert.ok(!parkingStatus(d,'E30').stopped)
})
test('Brake holds the car for a parking finish. A recent slide earns a bonus.',()=>{
  const d=createDriver(),r=newTour(route(1))
  r.along=r.track.length+bay.s;r.time=60;r.lastSlide=59
  d.reset(bay.x,-bay.s,0);d.speed=.2
  for(let i=0;i<100;i++)stepTour(r,d,dt,{brake:true},'E30')
  assert.ok(r.done&&r.stunt&&r.parkBonus>=2500)
  assert.equal(r.won,false)
})
