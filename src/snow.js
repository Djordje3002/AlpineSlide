import * as THREE from 'three'

// Mipmapped ice grain and a few half-filled tracks from earlier runs.
function maps(){
  let seed=9876
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const n=256,data=new Uint8Array(n*n)
  for(let i=0;i<data.length;i++)data[i]=rand()*256
  const grain=new THREE.DataTexture(data,n,n,THREE.RedFormat)
  grain.magFilter=THREE.LinearFilter
  grain.minFilter=THREE.LinearMipMapLinearFilter
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping
  grain.generateMipmaps=grain.needsUpdate=true
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#000'
  ctx.fillRect(0,0,1024,1024)
  ctx.translate(512,512)
  ctx.scale(11,11)
  for(let i=0;i<16;i++){
    const a=6.28*rand(),r=6+rand()*13,b=6.28*rand(),d=rand()*18,x=Math.cos(b)*d,z=Math.sin(b)*d
    const end=a+1+rand()*4.5
    ctx.strokeStyle='rgba(255,255,255,.36)'
    for(const offset of [-.81,.81]){
      for(const w of [.17,.07]){
        ctx.lineWidth=w
        ctx.beginPath()
        ctx.arc(x,z,r+offset,a,end)
        ctx.stroke()
      }
    }
  }
  const tracks=new THREE.CanvasTexture(canvas)
  tracks.anisotropy=4
  return {grain:{value:grain},tracks:{value:tracks}}
}

function ice(scene,track){
  const street=!!track
  const uniforms={...maps(),car:{value:new THREE.Vector4()},spec:{value:new THREE.Vector3()}}
  // Paint light spill and occlusion in the same pass as the frosted ground.
  const material=new THREE.ShaderMaterial({
    defines: street?{STREET:1}:{},
    uniforms,
    vertexShader:`
      varying vec2 p,roadUV;
      void main(){
        vec4 pos=modelMatrix*vec4(position,1.);
        p=pos.xz; roadUV=uv;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
    fragmentShader:`
      varying vec2 p,roadUV;
      uniform vec4 car;
      uniform vec3 spec;
      uniform sampler2D grain,tracks;
      float soft(vec2 q){return exp(-dot(q,q));}
      void main(){
        float r=length(p);
        float flake=texture2D(grain,p*.17).r;
        float sparkle=texture2D(grain,p*.38).r;
        float cloud=.55*texture2D(grain,p*.0016).r+.3*texture2D(grain,p*.009).r+.15*texture2D(grain,p*.046).r;
        float dust=texture2D(tracks,.5+vec2(p.x,-p.y)*.0107421875).r;
        vec3 sky=vec3(.54,.65,.82);
        vec3 c=sky+(.19*(cloud-.5)+.068*(flake-.5)+.057*(sparkle-.5));
        c+=.16*pow(sparkle,18.);
        c+=.12*smoothstep(37.,42.,r+cloud*1.6);
        c-=vec3(.22,.18,.14)*dust*(.7+flake*.6);
        c*=.62+.38*smoothstep(1.6,6.5,r);
        // Elongated reflections in the frozen surface from the central tree.
        vec2 view=p-cameraPosition.xz;
        vec2 axis=view/max(.001,length(view));
        float streak=dot(vec2(axis.y,-axis.x),p);
        float warm=soft(vec2(streak*.46,r*.11))*smoothstep(-4.,1.,-dot(axis,p));
        c+=vec3(.39,.19,.025)*warm*(.24+sparkle*flake*2.6);
        #ifdef STREET
        // roadUV stores lateral position and distance in metres. Tyre paths,
        // patchy salt, centre dashes and lamp reflections follow the bends.
        float u=roadUV.x, s=roadUV.y, w=${track?.width??7};
        float edge=abs(u);
        float side=step(0.,u);
        float intersection=0.;
        float crossing=0.;
        ${track?.junctions.map(j=>'intersection=max(intersection,1.-smoothstep(3.8,4.,abs(s-'+j.toFixed(3)+')));crossing=max(crossing,1.-smoothstep(1.1,1.15,abs(abs(s-'+j.toFixed(3)+')-6.)));').join('')??''}
        float groove=abs(abs(edge-w*.46)-.86);
        float frost=smoothstep(.38,.85,cloud+flake*.07)*.34;
        float lane=smoothstep(.21,.65,groove+.28*flake);
        float shoulder=smoothstep(w-1.55,w+.55,edge+.85*cloud+.51*flake);
        float grainA=(flake-.5)*.08+(sparkle-.5)*.067;
        c=mix(vec3(.155,.198,.27),vec3(.35,.44,.54),frost+lane*.45+cloud*.15)+grainA;
        c+=vec3(.46,.49,.51)*shoulder;
        float marking=(1.-smoothstep(.073,.098,edge))*(1.-step(3.8,mod(s+1.,9.)));
        marking+=1.-smoothstep(.063,.096,abs(edge-w+.85));
        marking=marking*(1.-intersection)+crossing*step(.52,fract(u+.5))*step(edge,w-1.2);
        c=mix(c,vec3(.89,.9,.91),min(1.,marking)*(.68+.21*flake));
        float lamp=mod(s+11.,22.)-11.;
        float glow=soft(vec2(lamp*.19,(edge-w)*.28));
        c+=glow*vec3(.41,.23,.066)*(.62+.62*sparkle);
        c+=vec3(.13,.084,.05)*soft(vec2(lamp*.13,edge*.22));
        float start=step(s,1.3)*step(edge,w-.77);
        c=mix(c,mix(vec3(.15),vec3(.85),mod(floor(u/.65)+floor(s/.65),2.)),start*.84);
        #endif
        vec2 v=p-car.xy;
        vec2 q=vec2(dot(v,car.zw),dot(v,vec2(-car.w,car.z)));
        vec2 dist=abs(q);
        vec2 sd=max(dist-vec2(.68,spec.x-.38),vec2(0.));
        float occlusion=.61*soft(sd*2.6)+.19*soft(sd*1.13);
        occlusion+=.35*soft((dist-vec2(.81,spec.y))*vec2(6.,4.));
        c=mix(c,vec3(.046,.067,.14),min(.94,occlusion));
        float z=-q.y-spec.x;
        float beam=soft(vec2((dist.x-.55)/(.49+.22*max(z,0.)),(z-1.5)*.17));
        beam*=smoothstep(-.1,1.,z);
        c+=vec3(.49,.365,.115)*beam*(.79+flake*.32);
        #ifdef STREET
        c+=vec3(.34,.31,.22)*soft(vec2(dist.x/(1.1+.14*max(0.,z)),(z-5.)*.092))*smoothstep(0.,1.,z);
        #endif
        vec2 tail=vec2(dist.x-.57,q.y-spec.x);
        float rear=soft(tail*vec2(2.4,.97))*smoothstep(-.24,.3,tail.y);
        c+=vec3(.45,-.141,-.14)*rear*spec.z*(.8+.42*flake);
        c=mix(c,vec3(.502,.573,.737),1.-exp(-.00013*dot(view,view)));
        gl_FragColor=vec4(c,1.);
      }`
  })
  if(street){
    const pts=[],uv=[],idx=[],n=Math.ceil(track.length/1.3)
    for(let j=0;j<=n;j++){
      const s=track.length*j/n
      for(const u of [-track.width-1.2,track.width+1.2]){
        const p=track.at(s,u)
        pts.push(p.x,0,p.z);uv.push(u,s)
      }
      const i=2*j
      if(j<n)idx.push(i,i+1,i+2,i+2,i+1,i+3)
    }
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3))
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx)
    scene.add(new THREE.Mesh(g,material))
    const base=new THREE.Mesh(new THREE.PlaneGeometry(1500,1500),new THREE.MeshLambertMaterial({color:0xb4c9ea}))
    base.rotation.x=-Math.PI/2;base.position.y=-.07;scene.add(base)
    return uniforms
  }
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(184,184),material)
  floor.rotation.x=-Math.PI/2
  scene.add(floor)
  return uniforms
}

// One recycled strip buffer for both tyre prints. The lifted edges read
// as two small ridges of powder along each compressed strip of snow.
function prints(scene){
  const cap=2700
  const geometry=new THREE.BufferGeometry()
  const coords=new THREE.BufferAttribute(new Float32Array(cap*8*3),3).setUsage(THREE.DynamicDrawUsage)
  const index=[]
  for(let i=0;i<cap*8;i+=4)index.push(i,i+1,i+2,i+2,i+1,i+3)
  geometry.setIndex(index)
  geometry.setAttribute('position',coords)
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      varying float offset;
      varying float alpha;
      void main(){
        offset=mod(float(gl_VertexID),2.)*2.-1.;
        alpha=position.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,.003,position.z,1.);
      }`,
    fragmentShader:`
      varying float offset;
      varying float alpha;
      void main(){
        float q=abs(offset);
        float ridge=smoothstep(.57,.75,q);
        vec3 color=mix(vec3(.048,.068,.115),vec3(.82,.89,1.),ridge);
        gl_FragColor=vec4(color,alpha*(1.-smoothstep(.75,1.,q))*(1.-.18*ridge));
      }`
  })
  const mesh=new THREE.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.renderOrder=-4
  scene.add(mesh)
  let px,pz,cx,sz,power,head,total
  function reset(){
    px=NaN
    head=total=0
    geometry.setDrawRange(0,0)
  }
  reset()
  function mark(x,z,c,s,strength){
    const distance=(x-px)**2+(z-pz)**2
    if(distance<.035)return
    if(distance<16){
      let k=head*8
      for(const wheel of [-.813,.813]){
        for(const w of [wheel-.166,wheel+.166])coords.setXYZ(k++,px+w*cx,power,pz-w*sz)
        for(const w of [wheel-.166,wheel+.166])coords.setXYZ(k++,x+w*c,strength,z-w*s)
      }
      coords.addUpdateRange(head*24,24)
      coords.needsUpdate=true
      head=(head+1)%cap
      total=Math.min(cap,total+1)
      geometry.setDrawRange(0,total*12)
    }
    px=x;pz=z;cx=c;sz=s;power=strength
  }
  return {mark,reset}
}

function spray(scene){
  const cap=260
  const g=new THREE.BufferGeometry()
  const p=new THREE.BufferAttribute(new Float32Array(cap*3),3).setUsage(THREE.DynamicDrawUsage)
  const info=new THREE.BufferAttribute(new Float32Array(cap*2),2).setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('position',p)
  g.setAttribute('info',info)
  const m=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{height:{value:700}},
    vertexShader:`
      attribute vec2 info;
      uniform float height;
      varying float opacity;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(info.x*height*projectionMatrix[1][1]/max(1.,-v.z),1.,180.);
        opacity=info.y*smoothstep(1.,2.5,-v.z);
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){
        vec2 q=2.*gl_PointCoord-1.;
        float a=1.-smoothstep(.04,1.,dot(q,q));
        gl_FragColor=vec4(.9,.95,1.,opacity*a*a);
      }`
  })
  const particles=new THREE.Points(g,m)
  particles.frustumCulled=false
  particles.onBeforeRender=renderer=>m.uniforms.height.value=renderer.domElement.height
  particles.renderOrder=3
  scene.add(particles)
  const slots=Array.from({length:cap},()=>({life:0}))
  let head,count
  function reset(){
    count=head=0
    for(const e of slots)e.life=0
    info.array.fill(0)
    info.needsUpdate=true
  }
  reset()
  function tick(dt,x,z,c,s,d,amount){
    const rand=Math.random
    count+=Math.min(dt,.1)*amount*115
    while(count>=1){
      count--
      const side=(head%2?1:-1)
      const scatter=side*(.38+rand()*1.8)-d.slip*3.8
      const back=Math.sign(d.speed)*(rand()*3+.4)
      const e=slots[head],chunk=rand()<.46
      e.x=x+side*.82*c;e.z=z-side*.82*s;e.y=.115
      e.vx=scatter*c+back*s;e.vz=back*c-scatter*s;e.vy=.38+rand()*(chunk?3.9:1.2)
      e.life=e.max=chunk?.61:.84+rand()*.56
      e.size=chunk?.014+.035*rand():.49+.54*rand()
      e.alpha=chunk?.92:amount*.3
      e.grav=chunk?10:.79
      head=(head+1)%cap
    }
    for(let i=0;i<cap;i++){
      const e=slots[i]
      if(e.life<=0)continue
      e.life-=dt
      e.x+=e.vx*dt;e.z+=e.vz*dt;e.y+=e.vy*dt;e.vy-=dt*e.grav
      if(e.y<0)e.life=0
      const t=Math.max(0,e.life/e.max)
      p.setXYZ(i,e.x,e.y,e.z)
      info.setXY(i,e.size*(1.24-t),e.alpha*t)
    }
    p.needsUpdate=info.needsUpdate=true
  }
  return {tick,reset}
}

export function createSnow(scene,track){
  const iceMap=ice(scene,track),trail=prints(scene),plume=spray(scene)
  function reset(){trail.reset();plume.reset()}
  function update(dt,d,model,braking){
    const s=Math.sin(d.yaw),c=Math.cos(d.yaw),sedan=model==='E34',axle=sedan?1.39:1.28
    const x=d.x+axle*s,z=d.z+axle*c
    const drift=Math.min(1,Math.abs(d.slip)*1.7)
    iceMap.car.value.set(d.x,d.z,c,-s)
    iceMap.spec.value.set(sedan?2.32:2.14,axle,braking?1.18:.69)
    trail.mark(x,z,c,s,track ? .07+drift*.52:.28+drift*.21)
    plume.tick(dt,x,z,c,s,d,Math.min(1,Math.abs(d.speed)/10)*(track ? .012+.69*drift:.19+.81*drift))
  }
  return {update,reset}
}
