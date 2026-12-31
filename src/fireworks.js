import * as T from 'three'

// Distant bursts in mountain space, with drag, gravity and fading trails.
// Evaluate from the replay clock so the same sparks follow a scrub backwards.
export function fireworks(parent,now,mood,random){
  const velocity=[],info=[],centers=[]
  for(let i=0;i<12;i++){
    const bearing=i*Math.PI/6+(i%2?-.14:.075)
    const y=40+random()*14
    for(let j=0;j<88;j++){
      const h=1-(j+.5)/44,r=Math.sqrt(1-h*h)
      const a=j*2.39996+random()*.22,v=13+random()*14
      const life=1.28+random()*.92
      for(let k=0;k<9;k++){
        velocity.push(Math.cos(a)*r*v,h*v,Math.sin(a)*r*v)
        centers.push(184*Math.sin(bearing),y,-184*Math.cos(bearing))
        info.push(i,k/8,life,j)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(centers,3))
  geo.setAttribute('speed',new T.Float32BufferAttribute(velocity,3))
  geo.setAttribute('spark',new T.Float32BufferAttribute(info,4))
  const dots=new T.Points(geo,new T.ShaderMaterial({
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    uniforms:{now,mood,scale:{value:1}},
    vertexShader:`
      attribute vec3 speed;
      attribute vec4 spark;
      uniform float now,scale;
      uniform vec3 mood;
      varying vec4 tone;
      void main(){
        float clock=now+.64+mod(spark.x*3.57,6.8);
        float t=mod(clock,6.8)-.32*spark.y;
        if(t<0.||t>spark.z){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
        float cycle=floor(clock/6.8);
        vec3 p=position+speed*(1.-exp(-1.25*t))*.92;
        p.y-=3.64*t*t;
        p.x+=sin(cycle*4.7+spark.x)*13.+1.45*t;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        float hue=mod(cycle+spark.x,3.);
        vec3 col=hue<1.?vec3(1.,.62,.22):hue<2.?vec3(.31,.88,1.):vec3(1.,.27,.43);
        float fade=(1.-smoothstep(.46,spark.z,t))*(1.-.86*spark.y);
        float pulse=.82+.18*sin(spark.w*7.+t*17.);
        tone=vec4(mix(col,vec3(1.),.39*(1.-spark.y)),fade*pulse*(1.-mood.z));
        gl_PointSize=scale*(spark.y==0.?5.6:3.6);
      }`,
    fragmentShader:`varying vec4 tone;
      void main(){
        vec2 p=gl_PointCoord-.5;
        gl_FragColor=vec4(tone.rgb,tone.a*(1.-smoothstep(.005,.23,dot(p,p))));
      }`
  }))
  dots.frustumCulled=false
  dots.onBeforeRender=renderer=>{
    dots.material.uniforms.scale.value=Math.max(.7,(renderer.getRenderTarget()?.height??renderer.domElement.height)/800)
  }
  parent.add(dots)
  return dots
}
