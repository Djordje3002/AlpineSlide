import test from 'node:test'
import assert from 'node:assert/strict'
import {route,wrap} from '../src/routes.js'
import {streetRun,driveStreet,recover} from '../src/street.js'
import {createDriver} from '../src/drive.js'
const dt=1/120
for(const model of ['W201','E30','E34'])for(const id of [0,1,2]){
  const r=route(id)
  test(model+' lap through '+r.name,()=>{
    const run=streetRun(r),d=createDriver()
    d.reset(2.6,0,0)
    let input
    for(let i=0;i<120*150&&!run.done;i++){
      // Digital steering taps, sampled at 12 Hz, with a lift on corner entry.
      if(i%10===0){
        const p=r.at(run.along+4)
        const error=wrap(p.h+d.yaw+d.slip)-run.pos.side*.048
        const turn=Math.abs(error)>.103?Math.sign(error):Math.sign(p.k)
        input={gas:d.speed<25||!p.k,right:turn>0,left:turn<0}
      }
      driveStreet(run,d,dt,input,model)
      assert.ok(Math.abs(run.pos.side)<=r.width)
      if(run.along<60)assert.equal(run.score,0)
    }
    assert.ok(run.won&&run.done&&run.progress<=r.turns.length)
    assert.ok(run.time>r.length/45)
    assert.ok(run.score>=250*r.goal)
  })
}
test('Gas alone cannot clear a lap and recovery costs two seconds',()=>{
  const d=createDriver(),run=streetRun(route(0))
  d.reset(2.6,0,0)
  for(let i=0;i<120*75;i++)driveStreet(run,d,dt,{gas:true},'E30')
  assert.equal(run.score,0)
  assert.ok(!run.done)
  const t=run.time,s=run.along
  recover(run,d)
  assert.equal(run.time,t+2)
  assert.ok(Math.abs(run.along-s)<.1)
  assert.equal(d.speed,0)
})
test('A gentle turn grips, a handbrake tap initiates a slide, a lift restores grip',()=>{
  function testSlip(handbrake){
    const d=createDriver(),run=streetRun(route(0))
    d.reset(0,0,0);d.speed=18
    for(let i=0;i<50;i++)driveStreet(run,d,dt,{right:true,handbrake:handbrake&&i<10},'E30')
    const peak=d.slip
    for(let i=0;i<60;i++)driveStreet(run,d,dt,{},'E30')
    return [peak,d.slip]
  }
  const [peak,rest]=testSlip(true)
  assert.ok(testSlip(false)[0]<.1)
  assert.ok(peak>.3 && rest<.09)
})
