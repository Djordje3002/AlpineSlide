import test from 'node:test'
import assert from 'node:assert/strict'
import {recorder,readLap,sampleLap,rival} from '../src/rival.js'
import * as T from 'three'

function setup(){
  const map=new Map()
  const storage={setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)}
  const run={time:0,gates:[{time:.05}]}
  const d={x:2,z:0,yaw:3.1}
  const trace=recorder('W201')
  trace.record(run,d)
  run.time=.1;d.z=-3;d.yaw=-3.1
  trace.record(run,d)
  run.time=2.2;d.z=45;run.won=run.done=true
  trace.record(run,d)
  return {run,trace,storage}
}

test('ghost interpolates angles across pi and disappears during resets',()=>{
  const {run,trace,storage}=setup()
  assert.ok(trace.save(storage,1,run))
  const lap=readLap(storage,1,run.time)
  assert.equal(lap.splits[0],.05)
  assert.equal(sampleLap(lap,.05).z,-1.5)
  assert.ok(Math.abs(sampleLap(lap,.05).yaw)>3.14)
  assert.equal(sampleLap(lap,1),undefined)
  assert.equal(sampleLap(lap,2.2).z,45)
  assert.equal(sampleLap(lap,2.3),undefined)
  assert.equal(readLap(storage,0,run.time),undefined)
  assert.equal(readLap(storage,1,run.time+1),undefined)
})
test('invalid runs, corrupted saves and unavailable storage are safe',()=>{
  const {run,trace,storage}=setup()
  assert.equal(trace.save({setItem(){throw Error()}},1,run),false)
  assert.equal(trace.save(storage,1,{...run,won:false}),false)
  for(const raw of ['{','null','{"time":1,"samples":[[],[]],"splits":[]}']){
    assert.equal(readLap({getItem:()=>raw},1,1),undefined)
  }
})
test('rival uses a separate scene node and fades on approach',()=>{
  const {run,trace,storage}=setup()
  trace.save(storage,1,run)
  const lap=readLap(storage,1,run.time)
  const world=new T.Scene(),group=new T.Group()
  group.add(new T.Mesh(new T.BoxGeometry()))
  const draw=rival(world,[{group,model:'W201'}])
  draw(lap,.05,{x:0,z:12})
  assert.ok(world.children[0].visible)
  assert.equal(world.children[0].children[0].geometry,group.children[0].geometry)
  assert.equal(group.position.z,0)
  draw(lap,.05,{x:2,z:-1})
  assert.ok(!world.children[0].visible)
})
