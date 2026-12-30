import test from 'node:test'
import assert from 'node:assert/strict'
import {createDriver} from '../src/drive.js'
import {route} from '../src/routes.js'
import {newCruise,stepCruise,resetCruise} from '../src/cruise.js'

for(const model of ['W201','E30','E34']){
  test(model+' free ride continues beyond a timed event',()=>{
    const d=createDriver(),run=newCruise()
    d.reset()
    for(let i=0;i<120*90;i++)stepCruise(run,d,1/120,{gas:true,right:true},model)
    assert.ok(!run.done&&!run.won&&run.bestChain>1&&run.score>0)
    const distance=d.distance
    resetCruise(run,d)
    assert.equal(d.distance,distance)
    assert.equal(d.speed,0)
  })
  for(let i=0;i<3;i++)test(model+' free ride wraps both ways on '+route(i).name,()=>{
    const track=route(i),run=newCruise(track),d=createDriver()
    d.reset(0,.02,0)
    run.along=track.length-.02
    run.pos=track.locate(d.x,d.z,run.along)
    d.speed=10
    stepCruise(run,d,1/120,{},model)
    assert.ok(!run.done&&run.along>=0&&run.along<1)
    assert.equal(run.laps,1)
    d.speed=-10
    stepCruise(run,d,1/120,{},model)
    assert.ok(!run.done&&run.along>track.length-1&&run.along<track.length)
    assert.equal(run.laps,0)
    const time=run.time,distance=d.distance
    resetCruise(run,d)
    assert.equal(run.time,time)
    assert.equal(d.distance,distance)
    assert.equal(run.traffic.length,0)
    assert.equal(run.gates.length,0)
  })
}
