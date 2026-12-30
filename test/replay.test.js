import test from 'node:test'
import assert from 'node:assert/strict'
import {route} from '../src/routes.js'
import {newTour} from '../src/precision.js'
import {createReplay} from '../src/replay.js'

test('Reviewing a drift interpolates heading, traffic and wheels without touching the live run',()=>{
  const replay=createReplay(),run=newTour(route(0)),L=run.track.length
  const d={x:0,z:0,yaw:3.13,speed:15,slip:.4,steer:.8}
  run.traffic[0].s=.5
  replay.record(10,d,run,true,{distance:0})
  d.z=-1;d.yaw=-3.13;run.gates[0].result='perfect';run.traffic[0].s=L-.5
  replay.record(10.1,d,run,false,{distance:1})
  replay.seek(.05)
  const moment=replay.sample()
  assert.ok(Math.abs(moment.d.yaw-Math.PI)<1e-6)
  assert.ok(Math.abs(moment.pose.distance-.5)<1e-6)
  assert.ok(!moment.run.gates[0].result)
  assert.equal(run.gates[0].result,'perfect')
  assert.ok(Math.abs(moment.run.traffic[0].s-L/2)>L/2-.001)
  assert.equal(d.z,-1)
  replay.toggle();replay.advance(1)
  assert.ok(!replay.playing)
  assert.equal(replay.sample().d.z,-1)
})
test('Replay bounds memory and starts over after a teleport',()=>{
  const replay=createReplay()
  for(let i=0;i<2400;i++)replay.record(i/60,{x:i/60,z:0},{},false,{})
  assert.ok(replay.duration<=12&&replay.duration>11.9)
  replay.seek(-99)
  assert.ok(Math.abs(replay.elapsed)<1e-6)
  replay.record(41,{x:60,z:0},{},false,{})
  assert.equal(replay.duration,0)
  replay.clear()
  assert.equal(replay.sample(),undefined)
})
