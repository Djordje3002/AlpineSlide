import * as T from 'three'

export function atmosphere(scene) {
  scene.fog=new T.FogExp2(0x8092bc,.0115)
  scene.add(new T.HemisphereLight(0xf4f5ff,0xa5aaec,1.7))
  const moon=new T.DirectionalLight(0xffeded,2)
  moon.position.set(16,21,12)
  scene.add(moon)
  const rim=new T.DirectionalLight(0xffbd88,1.15)
  rim.position.set(-6,4,-18)
  scene.add(rim)
  const sky=new T.Mesh(new T.SphereGeometry(245,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 p; void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p;
      void main(){
        vec3 v=normalize(p);
        float h=max(0.,v.y);
        vec3 c=mix(vec3(.87,.5,.41),vec3(.19,.26,.53),smoothstep(0.,.17,h));
        c=mix(c,vec3(.033,.077,.205),smoothstep(.14,.52,h));
        float d=distance(v,normalize(vec3(.48,.41,-1.)));
        c+=vec3(1.,.9,.73)*(.4*exp(-12.*d)+.24*exp(-4.*d)+1.-smoothstep(.039,.040,d));
        gl_FragColor=vec4(c,1.);
      }`
  }))
  sky.renderOrder=-100
  const backdrop=new T.Group();backdrop.add(sky);scene.add(backdrop)
  const s=[]
  for(let i=0;i<2000;i++){
    let a=Math.random()*6.283,b=Math.random()*1.35+.12
    s.push(Math.cos(a)*180*Math.cos(b),180*Math.sin(b),Math.sin(a)*180*Math.cos(b))
  }
  backdrop.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(s,3)),
    new T.PointsMaterial({color:0xfff1d8,size:.37,transparent:true,opacity:.86,fog:false})))
  const snow=new T.BufferGeometry()
  const flakes=[],count=innerWidth<700?3500:7200
  for(let i=0;i<count;i++)flakes.push(Math.random()*48-24,Math.random()*27-6,Math.random()*48-24)
  snow.setAttribute('position',new T.Float32BufferAttribute(flakes,3))
  const dots=new T.Points(snow,new T.ShaderMaterial({
    uniforms:{now:{value:0},scale:{value:1}},transparent:true,depthWrite:false,
    vertexShader:`uniform float now,scale; varying float a;
    void main(){
      vec3 p=position;
      float r=fract(p.x*73.28);
      p.x+=now*.78+sin(now*.8+p.z)*.6;
      p.z+=sin(p.y+now*.4);
      p.y-=now*(1.1+r);
      p=mod(p-cameraPosition+vec3(24.,9.,24.),vec3(48.,27.,48.))-vec3(24.,9.,24.);
      vec4 q=viewMatrix*vec4(p+cameraPosition,1.);
      gl_Position=projectionMatrix*q;
      gl_PointSize=clamp((21.+r*40.)*scale/max(1.,-q.z),1.,13.);
      a=(.5+.49*r)*smoothstep(.35,2.,-q.z)*(1.-smoothstep(17.,24.,length(p)));
    }`,
    fragmentShader:`varying float a; void main(){gl_FragColor=vec4(.94,.97,1.,a*(1.-smoothstep(.12,.5,length(gl_PointCoord-.5))));}`
  }))
  dots.frustumCulled=false
  dots.renderOrder=10
  scene.add(dots)
  return (t,h,camera)=>{backdrop.position.copy(camera.position);dots.material.uniforms.now.value=t;dots.material.uniforms.scale.value=h/800}
}
