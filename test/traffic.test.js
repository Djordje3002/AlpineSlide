import test from 'node:test'
import assert from 'node:assert/strict'
import {route,wrap} from '../src/routes.js'
import {advanceTraffic} from '../src/traffic.js'
import {newTour} from '../src/precision.js'
import {createDriver} from '../src/drive.js'

for(let id=0;id<3;id++){
  const track=route(id)
  test(track.name+' has continuous tangents, linked corners and room to park',()=>{
    const {turns,pieces,length}=track
    assert.ok(turns.reduce((n,t)=>n+t.len,0)>length*.70)
    assert.ok(pieces[0].len>88&&pieces.at(-1).len>103)
    for(const p of pieces){
      const q=track.at(p.s+p.len)
      assert.ok(Math.abs(wrap(p.h+p.len*p.k-q.h))<1e-6)
      if(!p.k&&p!==pieces[0]&&p!==pieces.at(-1))assert.ok(p.len<60)
    }
  })
  test(track.name+' traffic keeps left, clears the poles and never queues',()=>{
    const r=newTour(track),d=createDriver()
    const seen=new Set()
    for(let step=0;step<4400;step++){
      assert.ok(!advanceTraffic(r,d,1/16))
      for(const [i,car] of r.traffic.entries()){
        assert.ok(car.side< -3.5&&car.side-.92>=-track.width)
        const ahead=r.traffic[(i+1)%r.traffic.length]
        assert.ok((ahead.s-car.s+track.length)%track.length>55)
        for(const g of r.gates)if(Math.abs(g.s-car.s)<2.5){
          assert.ok(car.side+.93<g.side-g.half-.5)
          seen.add(g.index)
        }
      }
    }
    assert.equal(seen.size,r.gates.length)
  })
}
test('A traffic impact separates cars, breaks the streak and takes speed once',()=>{
  const track=route(0),r=newTour(track),d=createDriver(),car=r.traffic[0]
  r.along=car.s;r.pos=track.locate(car.side,-car.s,r.along);r.streak=2
  d.reset(car.side,-car.s,0);d.speed=24
  assert.ok(advanceTraffic(r,d,1/120))
  assert.ok(d.speed<24&&r.streak===0&&r.invalid>0&&d.x>car.side+1.7)
  const speed=d.speed
  assert.ok(!advanceTraffic(r,d,1/120))
  assert.equal(d.speed,speed)
})
