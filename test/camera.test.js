import test from 'node:test'
import assert from 'node:assert/strict'
import {createCameraRig} from '../src/camera.js'
import {route} from '../src/routes.js'

function rigAt(aspect=16/9){
  const captures=new Set(),handlers={}
  const canvas={
    clientWidth:900*aspect,clientHeight:900,style:{},
    addEventListener(event,listener){handlers[event]=listener},
    removeEventListener(event){delete handlers[event]},
    setPointerCapture(id){captures.add(id)},
    hasPointerCapture(id){return captures.has(id)},
    releasePointerCapture(id){captures.delete(id)}
  }
  const camera={
    aspect,near:.095,position:{set(x,y,z){Object.assign(this,{x,y,z})}},
    rotation:{set(x,y,z){Object.assign(this,{x,y,z})}},
    lookAt(x,y,z){this.target={x,y,z};this.bank=0},
    rotateZ(v){this.bank+=v},
    setViewOffset(w,h,x,y){this.view={enabled:true,x:x/w,y:y/h}},
    clearViewOffset(){this.view=null},
    updateProjectionMatrix(){}
  }
  const rig=createCameraRig(camera,canvas)
  const d={x:4.3,z:14,speed:0,yaw:Math.PI-.92,slip:0}
  const state={d,state:'menu',reducedMotion:true}
  const update=(n=1)=>{for(let i=0;i<n;i++)rig.update(1/60,state)}
  function send(type,x,y=0,id=1){
    handlers[type]?.({button:0,clientX:x,clientY:y,pointerId:id,deltaY:y,preventDefault(){}})
  }
  return {rig,camera,d,state,update,send,canvas,captures,handlers}
}

// Camera space in a Y-up world, projected onto the unit screen.
function corners(camera,d){
  const {position:e,target:t,bank,aspect,fov,view}=camera
  const dx=e.x-t.x,dy=e.y-t.y,dz=e.z-t.z
  const yaw=Math.atan2(dx,dz),pitch=Math.atan2(dy,Math.hypot(dx,dz))
  const s=Math.sin(yaw),c=Math.cos(yaw),sin=Math.sin(pitch),cos=Math.cos(pitch)
  const tangent=Math.tan(fov*Math.PI/360)
  const points=[]
  for(const u of [-1,1])for(const v of [-2.39,2.39])for(const h of [0,1.52]){
    const x=d.x+Math.cos(d.yaw)*u+Math.sin(d.yaw)*v-e.x
    const z=d.z-Math.sin(d.yaw)*u+Math.cos(d.yaw)*v-e.z
    const y=h-e.y
    const across=x*c-z*s
    const up=y*cos-(x*s+z*c)*sin
    const depth=-(x*s+z*c)*cos-y*sin
    const fx=(across*Math.cos(bank)+up*Math.sin(bank))/(2*depth*tangent*aspect)
    const fy=(up*Math.cos(bank)-across*Math.sin(bank))/(2*depth*tangent)
    points.push({x:.5+fx-(view?.x||0),y:.5-fy-(view?.y||0),depth})
  }
  return points
}

function visible(camera,d){
  for(const {x,y,depth} of corners(camera,d)){
    assert.ok(x>0&&x<1&&y>0&&y<1,'car leaves the screen')
    assert.ok(depth>camera.near,'camera cuts through the car')
  }
}

test('a full orbit keeps the vehicle clear of the garage controls',()=>{
  for(const aspect of [.43,.8,1,16/9,2.4]){
    const {rig,camera,d,state,update}=rigAt(aspect)
    for(const showcase of [false,true]){
      state.showcase=showcase
      for(let i=0;i<36;i++){
        rig.rotate(Math.PI/18)
        update()
        visible(camera,d)
        const xs=corners(camera,d).map(p=>p.x)
        const centre=(Math.min(...xs)+Math.max(...xs))/2
        assert.ok(Math.abs(centre-(aspect<=.8||showcase ? .5 : .68))<.001)
      }
    }
  }
})

test('drag rotates, pinch and wheel magnify, double click resets and cancel releases fingers',()=>{
  const {rig,camera,d,update,canvas,send,captures,handlers}=rigAt(1)
  update()
  const fov=camera.fov
  assert.equal(rig.toggleSpin(),true)
  update(90)
  assert.ok(camera.position.x>d.x)
  send('pointerdown',0);send('pointermove',canvas.clientWidth/4,50)
  update()
  assert.equal(rig.spinning,false)
  assert.ok(camera.position.x<d.x-5)
  send('pointerdown',325,50,2)
  send('pointermove',425,50,2)
  update()
  assert.ok(camera.fov<fov*.75)
  rig.cancel()
  assert.equal(captures.size,0)
  send('dblclick',0);update()
  assert.ok(Math.abs(camera.position.x-d.x)<.001)
  assert.ok(Math.abs(camera.fov-fov)<.001)
  send('wheel',0,-80);update()
  assert.ok(camera.fov<fov)
  rig.dispose()
  assert.equal(Object.keys(handlers).length,0)
})

test('driving recentres after release, photo mode stays put and returning restores the chase',()=>{
  const {rig,camera,d,state,update}=rigAt()
  Object.assign(d,{x:0,z:22,speed:17,yaw:0})
  Object.assign(state,{state:'running',reducedMotion:false})
  update()
  rig.rotate(Math.PI/2);update(28)
  assert.ok(camera.position.x>5)
  update(150)
  assert.ok(Math.abs(camera.position.x)<.001)
  state.state='photo';update()
  rig.rotate(-Math.PI/2);update(180)
  assert.ok(camera.position.x< -6)
  state.state='running';update(180)
  assert.ok(Math.abs(camera.position.x)<.001)
  assert.ok(!camera.view?.enabled)
  const height=camera.position.y
  assert.equal(rig.cycle(),'Cockpit');update()
  assert.ok(rig.inSeat)
  assert.equal(rig.cycle(),'Close');update()
  assert.ok(camera.position.y<height&&camera.position.y>2)
  assert.equal(rig.cycle(),'Wide')
  assert.equal(rig.cycle(),'Overhead')
  assert.equal(rig.cycle(),'Chase')
})

test('all views clear the kerbs and frame the driver on tight, bank-side slides',()=>{
  for(const aspect of [.42,16/9]){
    const {rig,camera,d,state,update}=rigAt(aspect)
    for(const id of [0,1,2]){
      const track=route(id)
      const along=track.turns.at(-1).s+1
      for(const side of [-5.6,5.6]){
        const p=track.at(along,side)
        Object.assign(d,{x:p.x,z:p.z,yaw:-p.h-.7,slip:.7})
        Object.assign(state,{state:'ready',street:true,run:{track,along}})
        for(let i=0;i<5;i++){
          if(i===4)state.state='photo'
          update()
          for(let a=0;a<24;a++){
            rig.rotate(Math.PI/12);update()
            const {x,z}=camera.position
            assert.ok(Math.abs(track.locate(x,z,along).side)<track.width)
            visible(camera,d)
          }
          if(i<4&&rig.cycle()==='Cockpit')rig.cycle()
        }
      }
    }
  }
})

test('camera clears the tree in practice and lifts for the parking approach',()=>{
  const {rig,camera,d,state,update}=rigAt()
  Object.assign(d,{x:0,z:5,yaw:Math.PI})
  state.state='running'
  update()
  assert.ok(camera.position.z>=4)
  visible(camera,d)
  const track=route(0)
  Object.assign(d,{x:2.6,z:22,yaw:0})
  Object.assign(state,{street:true,run:{track,parking:true,along:track.length-22}})
  rig.reset(true);update()
  assert.ok(camera.position.y>=11)
  visible(camera,d)
})

test('reduced motion suppresses roll, impact shake and high-speed lens effects',()=>{
  const {camera,d,state,update}=rigAt()
  Object.assign(d,{x:0,z:22,yaw:0})
  state.state='running'
  update()
  const {fov,position:{y}}=camera
  Object.assign(d,{speed:35,accel:12,lateral:-15})
  Object.assign(state,{shake:.12,time:1})
  update()
  assert.equal(camera.fov,fov)
  assert.equal(camera.position.y,y)
  assert.equal(Math.abs(camera.bank),0)
})

test('cockpit, replay, automatic parking view and garage keep the correct camera',()=>{
  for(const aspect of [.46,1.7]){
    const {rig,camera,state,update,d}=rigAt(aspect)
    const track=route(0)
    Object.assign(state,{state:'ready',street:true,run:{track,along:0}})
    Object.assign(d,{x:2.6,z:0,yaw:0,speed:20,slip:.5})
    assert.equal(rig.cockpit(),'Cockpit')
    update()
    assert.ok(rig.inSeat)
    assert.ok(camera.position.x<2.6&&camera.position.y>1.2&&camera.position.y<1.4)
    assert.ok(camera.rotation.y>0&&camera.rotation.y<d.slip)
    state.state='photo';update()
    assert.ok(!rig.inSeat)
    state.state='paused';update()
    assert.ok(rig.inSeat)
    state.state='running';state.run.parking=true;state.run.along=track.length-25;d.z=25;update()
    assert.ok(!rig.inSeat&&camera.position.y>=11)
    state.state='menu';update();assert.ok(!rig.inSeat)
  }
})
