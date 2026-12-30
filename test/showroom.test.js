import test from 'node:test'
import assert from 'node:assert/strict'
import {preferences,fleet} from '../src/showroom.js'

test('Fresh garage starts with the silver Mercedes and retains earlier BMW saves',()=>{
  const current=data=>fleet[preferences(data).carIndex].model
  assert.equal(current({}),'W201')
  assert.equal(current({car:0}),'E30')
  assert.equal(current({car:1}),'E34')
  assert.equal(current({vehicle:'W201',car:1}),'W201')
  assert.equal(current({vehicle:'unknown'}),'W201')
})
test('Finishes are independent, and invalid swatches restore stock colours',()=>{
  const selected=preferences({light:'Aurora',paint:{W201:5,E30:-1,E34:0}})
  assert.deepEqual(selected.paint,[5,3,0])
  assert.equal(selected.light,'Aurora')
  assert.equal(preferences({light:'unknown'}).light,'Dusk')
})
