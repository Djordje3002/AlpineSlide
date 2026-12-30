import * as T from 'three'

// Transformed emitter positions are collected alongside the static buildings.
// The wind and the soft pools of suspended snow cost one draw call each,
// without creating a light or a particle system for every street lamp.
export function villageAir(scene, world) {
  const chimneys = [], lanterns = [], point = new T.Vector3()
  const mood = scene.parent?.userData.alpineLight ?? {value:new T.Vector3(1,0,0)}
  const now = {value:0}, height = {value:800}
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')

  function flue(x, y, z) {
    point.set(x,y,z).applyMatrix4(world).toArray(chimneys,chimneys.length)
  }
  function lamp(x, y, z) {
    point.set(x,y,z).applyMatrix4(world).toArray(lanterns,lanterns.length)
  }

  function smoke() {
    const geometry = new T.BufferGeometry(), pos = [], offset = []
    for (let i=0; i<chimneys.length; i+=3) {
      for (let j=0; j<7; j++) {
        pos.push(chimneys[i],chimneys[i+1],chimneys[i+2])
        offset.push((i*.419+j/7)%1)
      }
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setAttribute('offset',new T.Float32BufferAttribute(offset,1))
    const material = new T.ShaderMaterial({
      uniforms:{now,height,mood}, transparent:true, depthWrite:false,
      vertexShader:`
        attribute float offset;
        uniform float now,height;
        uniform vec3 mood;
        varying float opacity;
        varying vec3 tint;
        void main(){
          float age=fract(offset+now*.14);
          float phase=now*.75+position.x+offset;
          vec3 p=position;
          p.y+=age*5.2;
          p.x+=age*age*(3.75+.83*sin(phase))+age*.39*sin(phase+age*7.);
          p.z+=age*.98*cos(phase*.83+age*3.);
          vec4 mv=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mv;
          float d=max(.01,-mv.z);
          float pixels=.5*height*projectionMatrix[1][1]/d;
          gl_PointSize=clamp(pixels*(.85+age*3.4),1.,152.);
          opacity=.235*smoothstep(0.,.12,age)*(1.-smoothstep(.22,1.,age));
          opacity*=1.-smoothstep(46.,112.,d);
          tint=vec3(.808,.82,.915)+mood.y*vec3(-.36,-.34,-.31)+mood.z*vec3(.14,.087,.02);
        }`,
      fragmentShader:`
        varying float opacity;
        varying vec3 tint;
        void main(){
          vec2 p=gl_PointCoord*2.-1.;
          float v=1.-smoothstep(.0,.995,dot(p,p));
          gl_FragColor=vec4(tint,opacity*v*v);
        }`
    })
    const stack = new T.Points(geometry,material)
    stack.onBeforeRender = renderer => { height.value=renderer.domElement.height }
    stack.frustumCulled = false
    scene.add(stack)
  }

  function shafts() {
    const geometry = new T.BufferGeometry(), pos = [], uv = [], index = []
    for (let i=0; i<lanterns.length; i+=3) {
      const k = pos.length/3
      for (let j=0; j<4; j++) pos.push(lanterns[i],lanterns[i+1],lanterns[i+2])
      uv.push(-1,0,1,0,-1,1,1,1)
      index.push(k,k+2,k+1,k+1,k+2,k+3)
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setIndex(index)
    const material = new T.ShaderMaterial({
      uniforms:{mood}, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
      vertexShader:`
        varying vec2 coord;
        varying float opacity;
        uniform vec3 mood;
        void main(){
          vec3 p=position;
          p.y*=1.-uv.y;
          vec4 v=modelViewMatrix*vec4(p,1.);
          v.x+=uv.x*(.29+position.y*uv.y*.59);
          coord=uv;
          opacity=(.139+.017*mood.y-.081*mood.z)*smoothstep(2.,8.,-v.z)*(1.-smoothstep(27.,78.,-v.z));
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`
        varying vec2 coord;
        varying float opacity;
        void main(){
          float beam=1.-smoothstep(.035,.98,abs(coord.x));
          float fade=smoothstep(.0,.064,coord.y)*(1.-smoothstep(.08,.985,coord.y));
          gl_FragColor=vec4(1.,.64,.325,opacity*beam*fade);
        }`
    })
    const field = new T.Mesh(geometry,material)
    field.frustumCulled = false
    scene.add(field)
  }

  function build() {
    if (chimneys.length) smoke()
    if (lanterns.length) shafts()
    return t => { now.value = reduced.matches ? 0 : t }
  }
  return {flue,lamp,build,mood}
}
