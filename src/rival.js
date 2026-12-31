import * as T from 'three'
import {wrap,clamp} from './routes.js'

// A 10 Hz trace is small enough for localStorage. Keep the two-second
// recovery penalty on the clock but never interpolate across a teleport.
const limit=6001
const key=id=>'alpine-slide.ghost.1.'+id
export function recorder(model){
  const samples=[]
  let next=0
  return {
    samples,
    record(r,d){
      if(r.time<next&&!r.done||samples.length>limit)return
      next=(Math.floor(r.time*10+1e-6)+1)/10
      samples.push([Math.round(r.time*1000),Math.round(d.x*100),Math.round(d.z*100),Math.round(wrap(d.yaw)*1000)])
    },
    save(storage,id,r){
      if(!r.won||!r.done||samples.length>limit)return false
      const lap={model,time:r.time,samples,splits:r.gates.map(g=>g.time)}
      try{storage.setItem(key(id),JSON.stringify(lap));return true}catch{return false}
    }
  }
}
export function readLap(storage,id,time){
  try{
    const lap=JSON.parse(storage.getItem(key(id)))
    if(!lap||lap.time!==time||!Array.isArray(lap.samples)||lap.samples.length>limit||
      !Array.isArray(lap.splits)||!lap.splits.every(n=>n===null||Number.isFinite(n)))return
    let prev=-1
    for(const row of lap.samples){
      if(!Array.isArray(row)||row.length!==4||!row.every(Number.isSafeInteger)||row[0]<prev)return
      prev=row[0]
    }
    if(lap.samples.length>1)return lap
  }catch{}
}
export function sampleLap(lap,seconds){
  const t=seconds*1000,s=lap.samples
  if(t>s.at(-1)[0]||t<s[0][0])return
  let i=0,j=s.length-1
  while(j-i>1){
    const k=(i+j)>>1
    if(s[k][0]>t)j=k
    else i=k
  }
  const a=s[i],b=s[j],ms=b[0]-a[0]
  if(ms>300&&t>a[0]&&t<b[0])return
  const f=ms?(t-a[0])/ms:0
  const coord=n=>(a[n]+(b[n]-a[n])*f)/100
  return {x:coord(1),z:coord(2),yaw:a[3]/1000+wrap((b[3]-a[3])/1000)*f}
}

// Reuse the exact body and wheel meshes. A single additive material and
// proximity fade keep the road readable when the two cars overlap.
export function rival(scene,cars){
  const body=new T.Group()
  const material=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{alpha:{value:0}},
    vertexShader:`varying float edge;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        edge=1.-abs(dot(normalize(normalMatrix*normal),normalize(-pos.xyz)));
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`varying float edge;uniform float alpha;
      void main(){
        float scan=.83+.17*sin(gl_FragCoord.y*1.57);
        gl_FragColor=vec4(.23,.92,1.,alpha*scan*(.22+.58*edge*edge));
      }`
  })
  scene.add(body)
  let model
  return (lap,seconds,d)=>{
    body.visible=false
    if(!lap)return
    const p=sampleLap(lap,seconds)
    if(!p)return
    const dist=Math.hypot(d.x-p.x,d.z-p.z)
    if(dist<3.6||dist>95)return p
    if(model!==lap.model){
      const source=cars.find(c=>c.model===lap.model)?.group
      if(!source)return
      body.clear()
      source.updateMatrixWorld(true)
      const inverse=source.matrixWorld.clone().invert()
      source.traverse(o=>{
        if(!o.isMesh||!o.geometry.attributes.normal)return
        const m=new T.Mesh(o.geometry,material)
        m.matrix.multiplyMatrices(inverse,o.matrixWorld)
        m.matrixAutoUpdate=false
        body.add(m)
      })
      model=lap.model
    }
    body.position.set(p.x,0,p.z)
    body.rotation.y=p.yaw
    material.uniforms.alpha.value=.75*clamp((dist-3.6)/3,0,1)*clamp((95-dist)/35,0,1)
    body.visible=true
    return p
  }
}
