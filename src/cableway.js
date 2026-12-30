import * as T from 'three'

// A reversible cable lift. Opposite cabins share one haul cable, so they
// decelerate together at the pylons and pass each other above the road.
export function cableway(track, kit, stations) {
  const {scene, world, put, bulb, bright, white, iron} = kit
  const span = track.width + 7, lane = 2.15
  const height = x => 13.1 + 2.25 * (x/span) ** 2
  const cabins = []
  for (const s of stations) {
    const p = track.at(s)
    world.makeRotationY(-p.h)
    world.setPosition(p.x,0,p.z)
    for (const side of [-1,1]) {
      const x=side*span, z=side*lane, top=height(span)
      put('pole',iron,x,top*.5,0,.31,top,.31)
      put('pole',0x637085,x,.75,0,.67,1.5,.67)
      put('box',iron,x,top,0,.56,.4,5.6)
      put('box',white,x,top+.24,0,.65,.14,5.65)
      bulb(x,top+.48,0,0xf54529,1.88)
      for (let j=0; j<12; j++) {
        const u=span*(j/6-1), v=span*((j+1)/6-1)
        const a=height(u), b=height(v)
        put('box',iron,(u+v)/2,(a+b)/2,z,Math.hypot(v-u,b-a)+.035,.072,.068,Math.atan2(b-a,v-u))
      }
      cabins.push({base:world.clone(), side, phase:s*.027})
    }
  }
  if (!cabins.length) return

  const body=[], lights=[], part=new T.Object3D()
  function block(color,x,y,z,w,h,d,tilt=0,lit=false) {
    part.position.set(x,y,z)
    part.scale.set(w,h,d)
    part.rotation.z=tilt
    part.updateMatrix()
    const list=lit ? lights : body
    list.push({matrix:part.matrix.clone(), tint:new T.Color(color)})
  }
  block(iron,0,-.78,0,.11,1.57,.14)
  block(iron,0,-.12,0,1.12,.27,.23)
  block(0xc41d23,0,-2.675,0,3.09,2.43,2.46)
  block(0x10263a,0,-2.39,0,3.14,1.26,2.5)
  block(white,0,-1.4,0,3.32,.22,2.68)
  block(white,0,-3.57,0,3.14,.11,2.49)
  block(iron,0,-3.93,0,2.89,.18,2.23)
  for (const side of [-1,1]) {
    block(iron,side*1.45,-2.39,0,.095,1.31,2.54)
    block(iron,0,-2.39,side*1.262,.094,1.31,.066)
    block(0xffb15a,-.74,-2.4,side*1.26,1.23,.92,.04,0,true)
    block(0xffce83,.74,-2.4,side*1.26,1.21,.92,.04,0,true)
    block(0xffcb75,side*1.58,-2.4,0,.045,.89,1.86,0,true)
    block(iron,side*1.616,-2.4,0,.045,1.28,.07)
    block(iron,side*.74,-3.11,1.44,.25,.29,.38)
    block(side>0?0x0cb4b1:0xffa62c,side*.77,-2.74,1.56,.14,2.75,.11,side*.13)
    block(white,side*.91,-1.71,1.56,.16,.16,.13,side*.13)
    block(0xff7641,side*1.22,-3.68,1.25,.21,.098,.041,0,true)
  }

  // Two shared batches for all crossings, including the back of every cabin
  // so the return trip and free camera have the same level of detail.
  const group = new T.Group(), box = new T.BoxGeometry()
  scene.add(group)
  function batch(items, material) {
    const mesh = new T.InstancedMesh(box,material,cabins.length*items.length)
    mesh.frustumCulled=false
    for (let i=0;i<mesh.count;i++) mesh.setColorAt(i,items[i%items.length].tint)
    group.add(mesh)
    return {items,mesh}
  }
  const batches=[batch(body,new T.MeshLambertMaterial()),batch(lights,bright)]
  const car = new T.Object3D(), base = new T.Matrix4(), matrix = new T.Matrix4()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function move(t) {
    for (let i=0;i<cabins.length;i++) {
      const c=cabins[i], phase=t*.269+c.phase
      const x=span*.719*Math.sin(phase)*c.side
      car.position.set(x,height(x),lane*c.side)
      car.rotation.z=.029*Math.sin(phase-.21)*c.side
      car.updateMatrix()
      base.multiplyMatrices(c.base,car.matrix)
      for (const {items,mesh} of batches) {
        for (let j=0;j<items.length;j++) {
          matrix.multiplyMatrices(base,items[j].matrix)
          mesh.setMatrixAt(i*items.length+j,matrix)
        }
      }
    }
    for (const {mesh} of batches) mesh.instanceMatrix.needsUpdate=true
  }
  move(0)
  return t => { if (!reduced.matches) move(t) }
}
