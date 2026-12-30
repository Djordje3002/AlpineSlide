import * as T from 'three'

// Work from the resolved canvas. The road, sky and additive sprites all
// keep their original display-space transfer functions and MSAA coverage.
export function createLens(renderer){
  const camera=new T.Camera(),screen=new T.Scene()
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const uniforms={source:{value:null},nearGlow:{value:null},farGlow:{value:null},
    stepUV:{value:new T.Vector2()},velocity:{value:0},printMode:{value:0},exposure:{value:1}}
  const pass=fragmentShader=>new T.ShaderMaterial({
    depthWrite:false,depthTest:false,uniforms,
    vertexShader:'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 v;
      uniform sampler2D source,nearGlow,farGlow;
      uniform vec2 stepUV;
      uniform float velocity,printMode,exposure;
      vec3 taps(vec2 uv){
        vec2 d=stepUV;
        return .25*(texture2D(source,uv-d).rgb+texture2D(source,uv+d).rgb+
          texture2D(source,uv+vec2(-d.x,d.y)).rgb+texture2D(source,uv+vec2(d.x,-d.y)).rgb);
      }
    `+fragmentShader
  })
  // Keep the white snow neutral. Hot saturated bulbs and amber windows
  // scatter much further into the air than the cooler midtones.
  const extract=pass(`
    vec3 light(vec2 offset){
      vec3 c=texture2D(source,v+offset*stepUV).rgb;
      float energy=max(c.r,max(c.g*.95,c.b*.86));
      float warm=smoothstep(.0,.28,c.r-c.b);
      return c*c*smoothstep(.78-.11*warm,1.,energy)*(.38+.62*warm);
    }
    void main(){
      gl_FragColor=vec4(.25*(light(vec2(1))+light(vec2(-1))+light(vec2(1,-1))+light(vec2(-1,1))),1.);
    }`)
  const diffuse=pass('void main(){gl_FragColor=vec4(.8*taps(v)+.2*texture2D(source,v).rgb,1.);}')
  const finish=pass(`
    void main(){
      vec2 p=v-.5,ray=p-vec2(0.,.075);
      float rim=smoothstep(.20,.58,length(ray))*velocity;
      vec3 col=texture2D(source,v).rgb;
      if(rim>.01){
        vec2 dir=ray*rim*.007;
        col=mix(col,.5*(texture2D(source,v+dir).rgb+texture2D(source,v-dir).rgb),rim*.52);
      }
      float l=dot(col,vec3(.22,.70,.08));
      vec3 bloom=texture2D(nearGlow,v).rgb*.35+texture2D(farGlow,v).rgb*.59;
      col=mix(vec3(l),col,1.07);
      col=mix(col,col*col*(3.-2.*col),.19);
      col+=vec3(-.012,.009,.031)*(1.-smoothstep(.1,.68,l));
      col+=bloom*(1.-clamp(col,0.,1.))*vec3(1.,.95,.94);
      col*=1.-.17*smoothstep(.115,.515,dot(p,p));
      // Photographic looks apply after the bloom so the captured PNG
      // and the preview have the same highlight roll-off.
      if(printMode>.5){
        float value=dot(col,vec3(.24,.66,.10));
        if(printMode<1.5){
          vec3 emulsion=mix(vec3(.014,.043,.096),vec3(1.,.765,.44),smoothstep(.22,.96,value));
          col=mix(col,emulsion,.22)+vec3(.05,.015,0.);
        }else if(printMode<2.5){
          col=mix(vec3(value),col,1.24)*vec3(.92,1.,1.06);
          col+=vec3(.008,.03,.053)*(1.-smoothstep(.13,.66,value));
        }else{
          col=vec3(smoothstep(.036,.938,value))*.94+vec3(.033,.039,.05);
        }
      }
      col=clamp(col,0.,1.);
      col=col*exposure/(1.+(exposure-1.)*col);
      gl_FragColor=vec4(col,1.);
    }`)
  const quad=new T.Mesh(geometry,extract)
  quad.frustumCulled=false;screen.add(quad)
  const target=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false})
  const small=target(),halo=target(),wide=target(),spread=target()
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let frame
  function resize(width,height){
    if(frame?.image.width===width&&frame.image.height===height)return
    frame?.dispose()
    frame=new T.FramebufferTexture(width,height)
    frame.minFilter=frame.magFilter=T.LinearFilter
    for(const t of [small,halo])t.setSize(Math.ceil(width/4),Math.ceil(height/4))
    for(const t of [wide,spread])t.setSize(Math.ceil(width/12),Math.ceil(height/12))
    uniforms.nearGlow.value=halo.texture;uniforms.farGlow.value=spread.texture
  }
  function draw(shader,src,dst,dist){
    uniforms.source.value=src
    uniforms.stepUV.value.set(dist/src.image.width,dist/src.image.height)
    quad.material=shader
    renderer.setRenderTarget(dst);renderer.render(screen,camera)
  }
  return (speed,printMode=0,ev=0)=>{
    uniforms.printMode.value=printMode
    uniforms.exposure.value=2**ev
    const {width,height}=renderer.domElement
    if(!width||!height)return
    resize(width,height)
    renderer.copyFramebufferToTexture(frame)
    draw(extract,frame,small,1)
    draw(diffuse,small.texture,halo,.87)
    draw(diffuse,halo.texture,wide,1.44)
    draw(diffuse,wide.texture,spread,1.22)
    uniforms.velocity.value=reduce.matches?0:T.MathUtils.smoothstep(speed,13,36)
    draw(finish,frame,null,0)
  }
}
