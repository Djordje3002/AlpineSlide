import * as T from 'three'

const tau=Math.PI*2
// A camera-relative mountain panorama. The facets and snow line are baked
// once so the scene does not need a distant shadow map or a ray march.
function alps(backdrop,random){
  const verts=[],colors=[],windows=[],lights=[]
  const color=new T.Color()
  const wave=x=>1-Math.abs(2*(x-Math.floor(x))-1)
  const at=(u,h,r)=>[Math.sin(tau*u)*r,h*r,-Math.cos(tau*u)*r]
  const add=(p,q,r,c)=>{
    verts.push(...p,...q,...r)
    for(let j=0;j<3;j++)colors.push(c.r,c.g,c.b)
  }
  const layers=[
    [226,19,.054,.077,0x887ca1,0xe8abb0,0xb1add1,0xffd1b9],
    [207,12,.038,.115,0x4c527e,0x78749b,0x8497c5,0xffd0bd],
    [188,9,.012,.081,0x343f67,0x52688f,0x667ba1,0x92a2c1]
  ]
  for(const [layer,[radius,freq,low,spread,shade,sun,blue,rose]] of layers.entries()){
    const dark=new T.Color(shade),light=new T.Color(sun)
    const ice=new T.Color(blue),peach=new T.Color(rose)
    const fog=new T.Color(0x6f84b2)
    const steps=560,profile=[],phase=.19+layer*.43
    for(let i=0;i<steps;i++){
      const u=i/steps
      const peak=wave(freq*u+phase+.18*Math.sin(u*tau*5))
      const spur=wave(31*u+phase+.23*Math.sin(u*tau*6))
      const mass=.44+.7*wave(5*u+.27+phase)+.18*wave(u*11)
      const elevation=low+spread*(peak*.87+.21*spur)*mass+.012*wave(74*u)+random()*.006
      profile.push(elevation)
    }
    for(let i=0;i<steps;i++){
      const u=i/steps,v=(i+1)/steps,a=profile[i],b=profile[(i+1)%steps]
      const cap=layer===2?0:Math.max(0,Math.min(.76,(a-.079)*7.2))
      const slope=(b-a)*steps/tau
      const facing=T.MathUtils.clamp(.4+slope*.49+.14*Math.cos(u*19),0,1)
      const left=at(u,a,radius),right=at(v,b,radius)
      const foot=(s,y)=>at(s+.002*Math.sin(tau*s*27),y*.25-.046,radius-10)
      const base=foot(u,a),end=foot(v,b)
      const split=at((u+v)/2,a*(.3+random()*.3),radius-6-random()*4)
      color.copy(dark).lerp(light,facing*.67).lerp(fog,.11)
      add(left,base,split,color)
      color.lerp(fog,.35);add(base,end,split,color)
      color.copy(dark).lerp(light,facing*.87);add(split,end,right,color)
      color.lerp(fog,.12);add(left,split,right,color)
      // Broken snowfields wrap around the rock grain, catching the last
      // warm light on the west faces while the shaded gullies stay blue.
      if(cap>0){
        const edge=(s,y)=>at(s,y*(.88-.52*cap*random()),radius-9)
        const e=edge(u,a),f=edge(v,b)
        const p=at(u,a,radius-9),q=at(v,b,radius-9)
        color.copy(ice).lerp(peach,facing*facing*.89)
        add(p,q,f,color)
        color.lerp(dark,.12+random()*.28);add(p,e,f,color)
      }
      if(layer===2){
        // Uneven spruce silhouettes and lights from hamlets on the hillside.
        for(let j=0;j<3;j++){
          const t=(j+.5)/3,x=u+t/steps,h=a+(b-a)*t
          color.copy(dark).lerp(light,random()*.4)
          add(at(x-.00047,h-.005,radius-1),at(x+.00047,h-.005,radius-1),
              at(x,h+.003+random()*.009,radius-1),color)
        }
        if(a>.025&&wave(23*u+.3)>.73){
          const row=a*(.34+random()*.23)
          for(let j=0;j<4;j++){
            windows.push(...at(u+j/(4*steps),row+random()*.006,radius-11))
            lights.push(1,.53+random()*.35,.18+random()*.33)
          }
        }
      }
    }
  }
  function geometry(pos,rgb){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    return g
  }
  const range=new T.Mesh(geometry(verts,colors),new T.MeshBasicMaterial({side:T.DoubleSide,fog:false,vertexColors:true}))
  backdrop.add(range)
  const town=new T.Points(geometry(windows,lights),new T.PointsMaterial({
    vertexColors:true,size:.64,transparent:true,opacity:.85,fog:false,depthWrite:false,blending:T.AdditiveBlending
  }))
  backdrop.add(town)
}

export function atmosphere(scene) {
  let seed=1935
  function random(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
  scene.fog=new T.FogExp2(0x6d80ad,.01055)
  scene.add(new T.HemisphereLight(0xdce8ff,0x8496d5,1.6))
  const moon=new T.DirectionalLight(0xffe5db,1.85)
  moon.position.set(16,21,12)
  scene.add(moon)
  const rim=new T.DirectionalLight(0xffb681,1.58)
  rim.position.set(-6,4,-18)
  scene.add(rim)
  const sky=new T.Mesh(new T.SphereGeometry(245,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{now:{value:0}},
    vertexShader:`varying vec3 p; void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p;
      uniform float now;
      void main(){
        vec3 v=normalize(p);
        float h=max(0.,v.y);
        vec3 c=mix(vec3(.94,.581,.472),vec3(.443,.345,.579),smoothstep(.07,.195,h));
        c=mix(c,vec3(.081,.116,.325),smoothstep(.132,.286,h));
        c=mix(c,vec3(.014,.026,.102),smoothstep(.24,.58,h));
        float az=dot(v.xz,vec2(.91,.415));
        float t=now*.071;
        float fold=sin(az*9.+t)+.42*sin(az*17.-t);
        float w=h-.236-.041*fold-.024*cos(az*5.-t);
        float ray=.77+.14*sin(az*93.+t*3.+h*3.)+.09*sin(az*179.-t);
        float ribbon=smoothstep(-.015,.018,w)*(1.-smoothstep(.014,.18,w));
        float veil=smoothstep(-.06,.004,w)*(1.-smoothstep(.0,.07,w));
        c+=mix(vec3(.016,.386,.29),vec3(.22,.095,.338),.48+.45*sin(az*5.+t))*
           (ribbon*ray+.29*veil)*(.77+.23*fold);
        float sh=w-.041-.028*sin(az*11.+t);
        c+=vec3(.068,.147,.185)*smoothstep(-.018,.005,sh)*(1.-smoothstep(.0,.065,sh))*ray;
        vec3 moon=normalize(vec3(.48,.272,-1.));
        float d=distance(v,moon);
        c+=vec3(1.,.78,.63)*(.33*exp(-23.*d)+.147*exp(-6.*d));
        c+=vec3(.067,.084,.105)*(1.-smoothstep(.0,.009,abs(d-.086)));
        c=mix(c,vec3(1.,.965,.849),1.-smoothstep(.033,.0345,d));
        gl_FragColor=vec4(c,1.);
      }`
  }))
  // Render the sky after opaque surfaces so buildings and mountains can
  // reject invisible sky fragments before the aurora shader runs.
  sky.renderOrder=90
  const backdrop=new T.Group();backdrop.add(sky);scene.add(backdrop)
  alps(backdrop,random)
  const s=[],starlight=[]
  for(let i=0;i<2400;i++){
    const a=random()*tau,b=random()*1.33+.145
    const glow=.24+.75*Math.pow(random(),3);starlight.push(glow,.95*glow,.91*glow)
    s.push(Math.cos(a)*237*Math.cos(b),237*Math.sin(b),Math.sin(a)*237*Math.cos(b))
  }
  backdrop.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(s,3)).setAttribute('color',new T.Float32BufferAttribute(starlight,3)),
    new T.PointsMaterial({vertexColors:true,size:.56,transparent:true,blending:T.AdditiveBlending,opacity:.79,fog:false,depthWrite:false})))
  const snow=new T.BufferGeometry()
  const flakes=[],count=innerWidth<700?3600:7400
  for(let i=0;i<count;i++)flakes.push(random()*48-24,random()*27-6,random()*48-24)
  snow.setAttribute('position',new T.Float32BufferAttribute(flakes,3))
  const dots=new T.Points(snow,new T.ShaderMaterial({
    uniforms:{now:{value:0},scale:{value:1}},transparent:true,depthWrite:false,
    vertexShader:`uniform float now,scale; varying float a,glow,blur;
    void main(){
      vec3 p=position;
      float r=fract(p.x*73.28);
      p.x+=now*.65+sin(now*.88+p.z)*.75+.6*sin(now*.32+p.y);
      p.z+=sin(p.y+now*.48);
      p.y-=now*(.84+r);
      p=mod(p-cameraPosition+vec3(24.,9.,24.),vec3(48.,27.,48.))-vec3(24.,9.,24.);
      vec4 q=viewMatrix*vec4(p+cameraPosition,1.);
      gl_Position=projectionMatrix*q;
      blur=1.-smoothstep(1.,5.,-q.z);
      gl_PointSize=clamp((18.+r*r*48.)*scale/max(1.,-q.z),1.,17.+blur*10.);
      glow=.5+.5*sin(p.y*.9+p.x*.73+now*1.1);
      a=(.41+.46*r)*smoothstep(.48,2.4,-q.z)*(1.-smoothstep(17.,24.,length(p)));
    }`,
    fragmentShader:`varying float a,glow,blur; void main(){
      vec2 uv=gl_PointCoord-.5;
      float d=dot(uv,uv);
      float halo=1.-smoothstep(.003,.25,d);
      float core=1.-smoothstep(.008,.081,d);
      gl_FragColor=vec4(mix(vec3(.75,.85,1.),vec3(1.,.956,.845),glow),
        a*(.37*halo+.63*core)*(1.-.55*blur));
    }`
  }))
  dots.frustumCulled=false
  dots.renderOrder=10
  scene.add(dots)
  return (t,h,camera)=>{backdrop.position.copy(camera.position);sky.material.uniforms.now.value=t;dots.material.uniforms.now.value=t;dots.material.uniforms.scale.value=h/800}
}
