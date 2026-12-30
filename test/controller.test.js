import test from 'node:test'
import assert from 'node:assert/strict'
import {createController} from '../src/controller.js'
import {createDriver} from '../src/drive.js'
import {route} from '../src/routes.js'
import {streetRun,driveStreet} from '../src/street.js'

test('Stick deadzone, trigger travel, button edges and disconnect',()=>{
  const read=createController(),input={}
  const pad={mapping:'standard',connected:true,axes:[.09,0,-.7],
    buttons:Array.from({length:16},()=>({pressed:false,value:0}))}
  pad.buttons[3].pressed=true
  pad.buttons[7].value=.65
  const a=read([null,pad],input)
  assert.ok(a.camera&&a.look<0)
  assert.equal(input.turn,0)
  assert.ok(input.gas>.5&&input.gas<.7)
  assert.ok(!read([pad],{}).camera)
  assert.ok(read([] ,{}).lost)
  assert.ok(!read([],{}).lost)
})
test('Analogue throttle and steering allow intermediate inputs in both modes',()=>{
  for(const street of [true,false]){
    const trial=gas=>{
      const d=createDriver(),r=streetRun(route(0))
      d.reset(0,0,0)
      for(let i=0;i<120;i++){
        const input={turn:.4,gas}
        if(street)driveStreet(r,d,1/120,input,'W201')
        else d.step(1/120,input,'W201')
      }
      assert.ok(d.steer>.39&&d.steer<=.4)
      return d.speed
    }
    const half=trial(.5)
    assert.ok(half>0&&half<trial(1))
  }
})
