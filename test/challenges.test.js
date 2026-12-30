import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createDriver} from '../src/drive.js'
import {newRun,stages,tick} from '../src/events.js'
const dt=1/120
for(const model of ['W201','E30','E34'])for(const [index,stage] of stages.entries()){
  test(model+' · '+stage.name,()=>{
    const d=createDriver(),run=newRun(index)
    for(let i=0;i<stage.time*120;i++){
      const right=index!==2 || Math.floor(i/360)%2===0
      d.step(dt,{gas:true,right,left:!right},model)
      tick(run,d,dt)
      const r=Math.hypot(d.x,d.z)
      assert.ok(r>=4.52&&r<=40.98)
      if(i<stage.time*120-1)assert.ok(!run.done)
    }
    assert.ok(run.won && run.done && run.score>0)
    assert.equal(run.remaining,0)
    const score=run.score
    tick(run,d,dt)
    assert.equal(run.score,score)
  })
}
test('A crash breaks a chain but keeps the points',()=>{
  const run=newRun(0),d={x:10,z:10,speed:15,slip:.48,impact:0}
  for(let i=0;i<1200;i++)tick(run,d,dt)
  assert.equal(run.multiplier,4)
  const score=run.score
  tick(run,{...d,impact:10},dt)
  assert.equal(run.multiplier,1)
  assert.equal(run.score,score)
})
test('No points from parking, reverse or straight driving',()=>{
  const run=newRun(1)
  for(const [speed,slip] of [[0,.6],[-7,.8],[14,0]])
    for(let i=0;i<1500;i++)tick(run,{x:0,z:22,speed,slip,impact:0},dt)
  assert.ok(!run.won && run.score===0)
})
