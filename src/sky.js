import * as T from 'three'

export function atmosphere(scene) {
  scene.fog=new T.FogExp2(0x6f84b2,.01055)
  scene.add(new T.HemisphereLight(0xe0e9ff,0x8a9dd2,1.58))
  const moon=new T.DirectionalLight(0xffe3d3,1.86)
  moon.position.set(16,21,12)
  scene.add(moon)
  const rim=new T.DirectionalLight(0xffbf7f,1.52)
  rim.position.set(-6,4,-18)
  scene.add(rim)
  const sky=new T.Mesh(new T.SphereGeometry(245,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{now:{value:0}},
    vertexShader:`varying vec3 p; void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p;
      uniform float now;
      float ridge(float u){
        return 1.-abs(2.*fract(u)-1.);
      }
      void main(){
        vec3 v=normalize(p);
        float h=max(0.,v.y);
        vec3 c=mix(vec3(.75,.45,.44),vec3(.19,.245,.48),smoothstep(0.,.14,h));
        c=mix(c,vec3(.022,.04,.136),smoothstep(.1,.49,h));
        // A soft, slow-moving aurora just above the skyline.
        float az=dot(v.xz,vec2(.79,.61));
        float w=.229+.043*sin(az*6.+now*.096)+.021*cos(az*11.-now*.047);
        float curtain=smoothstep(w-.05,w+.018,h)*(1.-smoothstep(w,w+.19,h));
        float ray=.71+.15*sin(az*69.+now*.32)+.14*sin(az*39.-now*.27);
        c+=mix(vec3(.021,.215,.188),vec3(.135,.071,.228),.5+.5*cos(az*6.1))*curtain*ray;
        vec3 moon=normalize(vec3(.48,.274,-1.));
        float d=distance(v,moon);
        c+=vec3(.9,.83,.64)*(.18*exp(-24.*d)+.135*exp(-5.*d));
        c=mix(c,vec3(1.,.943,.806),1.-smoothstep(.032,.034,d));
        // Two continuous alpine silhouettes beyond the last row of trees.
        if(v.y<.24){
          float a=atan(v.x,-v.z)*.15915494;
          float farPeak=.059+.091*ridge(15.*a+.42)+.035*ridge(33.*a)+.012*ridge(81.*a+.5);
          float spine=farPeak+.008*ridge(143.*a+.2);
          float face=ridge(a*55.+h*5.)*.13;
          float cap=smoothstep(.114,.123,h+.027*ridge(a*62.-h*3.)+.007*ridge(a*141.));
          vec3 rock=mix(vec3(.324,.374,.561),vec3(.772,.733,.805),cap)+face;
          rock=mix(vec3(.561,.618,.754),rock,smoothstep(.012,.135,h));
          c=mix(c,rock,1.-smoothstep(spine-.001,spine+.001,v.y));
          float foothill=.028+.062*ridge(10.*a+.1)+.025*ridge(29.*a+.41)+.008*ridge(a*89.);
          c=mix(c,vec3(.316,.388,.567)+.072*ridge(39.*a+h*3.),1.-smoothstep(foothill-.002,foothill+.002,v.y));
        }
        gl_FragColor=vec4(c,1.);
      }`
  }))
  sky.renderOrder=-100
  const backdrop=new T.Group();backdrop.add(sky);scene.add(backdrop)
  const s=[],starlight=[]
  for(let i=0;i<2000;i++){
    let a=Math.random()*6.283,b=Math.random()*1.33+.21
    const glow=.19+.79*Math.pow(Math.random(),3);starlight.push(glow,.95*glow,.84*glow)
    s.push(Math.cos(a)*180*Math.cos(b),180*Math.sin(b),Math.sin(a)*180*Math.cos(b))
  }
  backdrop.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(s,3)).setAttribute('color',new T.Float32BufferAttribute(starlight,3)),
    new T.PointsMaterial({vertexColors:true,size:.39,transparent:true,blending:T.AdditiveBlending,opacity:.73,fog:false,depthWrite:false})))
  const snow=new T.BufferGeometry()
  const flakes=[],count=innerWidth<700?3500:7200
  for(let i=0;i<count;i++)flakes.push(Math.random()*48-24,Math.random()*27-6,Math.random()*48-24)
  snow.setAttribute('position',new T.Float32BufferAttribute(flakes,3))
  const dots=new T.Points(snow,new T.ShaderMaterial({
    uniforms:{now:{value:0},scale:{value:1}},transparent:true,depthWrite:false,
    vertexShader:`uniform float now,scale; varying float a,glow;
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
      glow=.5+.5*sin(p.y*.9+p.x*.73+now*1.1);
      a=(.41+.46*r)*smoothstep(.35,2.,-q.z)*(1.-smoothstep(17.,24.,length(p)));
    }`,
    fragmentShader:`varying float a,glow; void main(){gl_FragColor=vec4(mix(vec3(.8,.88,1.),vec3(1.,.956,.845),glow),a*(1.-smoothstep(.12,.5,length(gl_PointCoord-.5))));}`
  }))
  dots.frustumCulled=false
  dots.renderOrder=10
  scene.add(dots)
  return (t,h,camera)=>{backdrop.position.copy(camera.position);sky.material.uniforms.now.value=t;dots.material.uniforms.now.value=t;dots.material.uniforms.scale.value=h/800}
}
