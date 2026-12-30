import test from 'node:test'
import assert from 'node:assert/strict'
import {createCar} from '../src/car.js'
import {tuning} from '../src/tuning.js'

// Textures use 2D canvases for the number plates and paint reflection
// probe. Geometry tests only need those drawing calls to be available.
const canvasContext={
  fillRect(){},fillText(){},beginPath(){},arc(){},fill(){},stroke(){},
  createLinearGradient(){return {addColorStop(){}}}
}
function build(model){
  const saved=globalThis.document
  globalThis.document={createElement:()=>({getContext:()=>canvasContext})}
  try{return createCar(model,'#aebac6')}
  finally{
    if(saved===undefined)delete globalThis.document
    else globalThis.document=saved
  }
}
for(const model of ['W201','E30','E34']){
  test(model+' · car meshes, wheelbase and reversible paint',()=>{
    const car=build(model),meshes=[]
    car.group.traverse(o=>{if(o.isMesh)meshes.push(o)})
    for(const mesh of meshes){
      for(const attr of Object.values(mesh.geometry.attributes))
        assert.ok(attr.array.every(Number.isFinite))
    }
    const instances=new Map()
    for(const {geometry,parent} of meshes){
      if(!instances.has(geometry))instances.set(geometry,[])
      instances.get(geometry).push(parent.position.z)
    }
    const hubs=[...instances.values()].find(z=>z.length===4)
    assert.ok(hubs,'all four wheels should share one geometry')
    assert.equal(Math.max(...hubs)-Math.min(...hubs),tuning(model).wheelbase)
    const colors=()=>meshes.map(m=>m.geometry.attributes.color?.array.slice())
    const original=colors()
    car.setPaint('#f33424')
    const altered=colors().filter((a,i)=>a?.some((n,j)=>n!==original[i][j]))
    assert.equal(altered.length,1,'paint should only change the bodywork')
    car.setPaint('#aebac6')
    assert.deepEqual(colors(),original)
    for(const speed of [0,-4,15,27]){
      car.update(1/30,speed,-.7,true,.43)
      car.group.updateMatrixWorld(true)
      for(const m of meshes)assert.ok(m.matrixWorld.elements.every(Number.isFinite))
    }
  })
}
