import {tuning} from './tuning.js'
import {bay} from './precision.js'
import {crossing} from './bridge.js'
import * as THREE from 'three'

// Mipmapped ice grain and a few half-filled tracks from earlier runs.
function maps(){
  let seed=9876
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const n=256,data=new Uint8Array(n*n)
  for(let i=0;i<data.length;i++)data[i]=rand()*256
  const grain=new THREE.DataTexture(data,n,n,THREE.RedFormat)
  grain.magFilter=THREE.LinearFilter
  grain.minFilter=THREE.LinearMipmapLinearFilter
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
  const uniforms={mood:scene.parent?.userData.alpineLight??{value:new THREE.Vector3(1,0,0)},...maps(),mirror:{value:null},resolution:{value:new THREE.Vector3()},car:{value:new THREE.Vector4()},spec:{value:new THREE.Vector3()}}
  if(street){
    uniforms.headlights={value:new THREE.Vector4(0,10000,0,1)}
    uniforms.arch={value:new THREE.Vector4(-10000,0,0,0)}
    uniforms.bayLight={value:new THREE.Vector4(bay.x,-bay.s,0,0)}
  }
  // Paint light spill and occlusion in the same pass as the frosted ground.
  const material=new THREE.ShaderMaterial({
    defines: street?{STREET:1}:{},
    uniforms,
    vertexShader:`
      #ifdef STREET
      varying vec2 roadRight;
      #endif
      varying vec2 p,roadUV;
      #ifdef STREET
      attribute vec2 tangentXZ;
      #endif
      void main(){
        #ifdef STREET
        roadRight=tangentXZ;
        #endif
        vec4 pos=modelMatrix*vec4(position,1.);
        p=pos.xz; roadUV=uv;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
    fragmentShader:`
      #ifdef STREET
      varying vec2 roadRight;
      uniform vec4 headlights,arch,bayLight;
      #endif
      varying vec2 p,roadUV;
      uniform vec4 car;
      uniform vec3 spec,mood;
      uniform sampler2D grain,tracks,mirror;
      uniform vec3 resolution;
      float soft(vec2 q){return exp(-dot(q,q));}
      void main(){
        vec2 view=p-cameraPosition.xz;
        vec3 c;
        float r=length(p);
        float flake=texture2D(grain,p*.17).r;
        float sparkle=texture2D(grain,p*.38).r;
        float cloud=.55*texture2D(grain,p*.0016).r+.3*texture2D(grain,p*.009).r+.15*texture2D(grain,p*.046).r;
        #ifndef STREET
        float dust=texture2D(tracks,.5+vec2(p.x,-p.y)*.0107421875).r;
        vec3 sky=vec3(.54,.65,.82);
        c=sky+(.19*(cloud-.5)+.068*(flake-.5)+.057*(sparkle-.5));
        c+=.16*pow(sparkle,18.);
        c+=.12*smoothstep(37.,42.,r+cloud*1.6);
        c-=vec3(.22,.18,.14)*dust*(.7+flake*.6);
        c*=.62+.38*smoothstep(1.6,6.5,r);
        // Elongated reflections in the frozen surface from the central tree.
        vec2 axis=view/max(.001,length(view));
        float streak=dot(vec2(axis.y,-axis.x),p);
        float warm=soft(vec2(streak*.46,r*.11))*smoothstep(-4.,1.,-dot(axis,p));
        c+=vec3(.39,.19,.025)*warm*(.24+sparkle*flake*2.6);
        // Broken discs of warm light reflected by the polished plaza.
        float mist=texture2D(grain,p*vec2(.014,.092)).r;
        vec2 treeMirror=p+view*(2.6/max(1.,cameraPosition.y));
        float spoke=atan(treeMirror.y,treeMirror.x)*3.81972;
        float amber=soft(vec2((fract(spoke)-.5)*4.,(length(treeMirror)-37.)*.168));
        c+=vec3(.45,.184,.047)*amber*(.35+mist*.85);
        c+=vec3(.046,.067,.12)*(cloud-.6);
        c-=.083*(1.-smoothstep(.02,.1,abs(mist-.45)))*dust;
        #else
        // roadUV stores lateral position and distance in metres. Tyre paths,
        // patchy salt, centre dashes and lamp reflections follow the bends.
        float u=roadUV.x, s=roadUV.y, w=${track?.width??7};
        float edge=abs(u);
        float intersection=0.;
        float crossing=0.;
        ${track?.junctions.map(j=>'intersection=max(intersection,1.-smoothstep(3.8,4.,abs(s-'+j.toFixed(3)+')));crossing=max(crossing,1.-smoothstep(1.1,1.15,abs(abs(s-'+j.toFixed(3)+')-6.)));').join('')??''}
        // Low-frequency thaw patches and elongated tyre-polished channels.
        float away=length(view);
        float micro=texture2D(grain,vec2(u*.035,s*.003)).r;
        float broken=texture2D(grain,vec2(u*.013,s*.072)).r;
        float polish=texture2D(grain,vec2(u*.29,s*.009)).r;
        float grit=texture2D(grain,vec2(u*.079,s*.41)).r;
        float drift=texture2D(grain,vec2(u*.002,s*.00079)).r-.5;
        float groove=abs(abs(edge-w*.46+drift*.75)-.86);
        float frost=smoothstep(.48,.86,cloud+.085*flake+.055*micro);
        float lane=smoothstep(.11,.59,groove+.21*(micro-.5)+.09*(flake-.5));
        // Feathery banks layer dragged snow, ridged slush and a pale crest.
        float margin=edge-w+.87*cloud+.32*flake+.3*micro+.32*(polish-.5);
        float shoulder=smoothstep(-.53,.59,margin);
        float slush=smoothstep(-1.62,-.36,margin)*smoothstep(.47,.77,.44*cloud+.35*polish+.21*sparkle);
        float grainA=(flake-.5)*.09+(sparkle-.5)*.079+(micro-.5)*.034;
        float glaze=1.-smoothstep(.405,.525,.65*cloud+.24*micro+.11*flake);
        float wet=clamp(.97-cloud*.64-lane*.22+(broken-.5)*.31+glaze*.29,0.,1.)*(1.-shoulder*.97);
        float grazing=1.-cameraPosition.y/max(1.,length(vec3(view,cameraPosition.y)));
        c=mix(vec3(.042,.069,.132),vec3(.398,.487,.59),.225+frost*.36+lane*.205)+grainA;
        c-=vec3(.043,.035,.02)*glaze;
        c+=vec3(.104,.187,.308)*grazing*wet;
        c+=.032*(polish-.5)+.019*(grit-.5);
        c=mix(c,vec3(.56,.67,.83)+grainA,slush*.69);
        c-=.055*soft(vec2((margin+.21)*5.,0.));
        c=mix(c,vec3(.686,.777,.925)+grainA*.92+.17*(cloud-.5),shoulder);
        // Faded paint with antialiased edges and grit over the markings.
        float aa=clamp(fwidth(u)*.76,.012,.27);
        float limit=${(track?.length??0).toFixed(3)}-s;
        float parking=bayLight.z*smoothstep(13.,17.,limit)*(1.-smoothstep(31.,36.,limit));
        float marking=(1.-smoothstep(.083-aa,.083+aa,edge))*(1.-step(3.8,mod(s+1.,9.)));
        marking+=1.-smoothstep(.072-aa,.072+aa,abs(edge-w+.85));
        marking=marking*(1.-intersection)+crossing*step(.52,fract(u+.5))*step(edge,w-1.2);
        c=mix(c,vec3(.87,.89,.92),min(1.,marking)*(.56+.31*flake+.12*micro)*(1.-parking));
        // Tangent-space virtual lamps. Project their mirrored position onto
        // the damp road, stretching and breaking the streaks across the grain.
        vec2 across=normalize(roadRight);
        vec2 sight=vec2(dot(view,across),dot(view,vec2(across.y,-across.x)))/max(cameraPosition.y,1.);
        vec2 ripple=vec2(grit-.5,broken-.5)+.65*vec2(flake-.5,sparkle-.5);
        float bridge=smoothstep(14.,21.,s)*(1.-smoothstep(79.,86.,s));
        vec2 mirrored=roadUV+sight*mix(5.02,4.7,bridge);
        mirrored+=vec2(broken-.5,flake-.5)*vec2(1.33,2.8);
        float lamp=mod(s+11.,22.)-11.;
        float reflected=mix(mod(mirrored.y+11.,22.)-11.,mod(mirrored.y-10.,16.)-8.,bridge);
        lamp=mix(lamp,mod(s-10.,16.)-8.,bridge);
        float glow=soft(vec2(lamp*.225,(edge-w)*.33));
        float line=abs(mirrored.x)-w-.33+bridge*.96;
        float shaft=soft(vec2(line*.53,reflected*.2));
        float hot=soft(vec2(line*1.37,reflected*.35));
        float rough=(.39+1.53*broken*flake)*wet;
        c+=(vec3(.5,.278,.089)*shaft+vec3(.88,.613,.29)*hot)*rough*(1.-smoothstep(16.,40.,away));
        c+=glow*vec3(.25,.15,.058)*(.72+.51*sparkle);
        c+=vec3(.09,.058,.032)*soft(vec2(lamp*.15,edge*.22));
        // Ribbon lights under the bridge and amber window panes by the kerb.
        // Distort in road coordinates so highlights follow the viewing angle.
        vec2 wire=roadUV+sight*1.13+ripple*.58;
        float rail=soft(vec2((abs(wire.x)-w-.57)*2.3,(fract(wire.y*.5)-.5)*2.7));
        c+=vec3(.98,.43,.079)*rail*rough*bridge;
        vec2 pane=roadUV+sight*2.21+ripple*1.18;
        float rows=soft(vec2((abs(pane.x)-w-1.92)*.59,(fract((pane.y+2.)*.25)-.5)*3.34));
        float town=1.-smoothstep(.67,.88,fract((s+${(track?.id??0)*104}.)/530.));
        c+=vec3(.51,.241,.072)*rows*(.26+rough)*town*(1.-bridge)*(1.-shoulder);
        float garland=soft(vec2((fract(mirrored.x*.82)-.5)*3.1,reflected*.85));
        vec3 bulbs=mix(vec3(.087,.55,.66),vec3(.78,.16,.063),step(.5,fract(mirrored.x*.21)));
        c+=bulbs*garland*rough*town*.43*(1.-bridge);
        // Two amber columns locate a drift gate. The blue bay reflects on approach.
        vec2 posts=roadUV-arch.xy+ripple*.55;
        vec2 gateMirror=posts+sight*3.98;
        float gateGlow=soft(vec2((abs(posts.x)-arch.z)*1.25,posts.y*.32));
        float strip=soft(vec2(gateMirror.y*.74,max(0.,abs(gateMirror.x)-arch.z)));
        c+=vec3(.93,.46,.045)*arch.w*(gateGlow*.46+strip*.35*rough);
        vec2 slot=p-bayLight.xy+vec2(.16,.66)*ripple;
        float outline=soft(vec2((abs(slot.x)-2.5)*1.7,max(abs(slot.y)-4.65,0.)*.54));
        c+=mix(vec3(.02,.43,.6),vec3(.07,.57,.27),bayLight.w)*outline*bayLight.z;
        // Wet asphalt catches the oncoming headlights as they move across a bend.
        vec2 source=p+view*(.72/max(cameraPosition.y,1.))-headlights.xy+.26*ripple;
        vec2 lightsUV=vec2(dot(source,headlights.zw),dot(source,vec2(-headlights.w,headlights.z)))-vec2(0.,2.1);
        float head=soft(vec2((abs(lightsUV.x)-.61)*3.88,lightsUV.y*.35));
        float wash=soft(vec2(lightsUV.x*.57,(lightsUV.y-2.)*.173));
        c+=vec3(.92,.78,.53)*(head+.24*wash)*(.26+rough);
        c+=.15*pow(sparkle,15.)*(shoulder+frost);
        #endif
        // A shallow, rippled reflection with a broken edge under the car.
        if(resolution.z>.5){
          vec2 uv=gl_FragCoord.xy/resolution.xy;
          uv.y=1.-uv.y;
          uv+=vec2(flake-.5,sparkle-.5)*vec2(.008,.027);
          vec4 reflectedScene=texture2D(mirror,uv);
          vec3 color=sqrt(max(vec3(.001),reflectedScene.rgb));
          #ifdef STREET
          float amount=(.19+.32*wet)*(.52+.71*grit)*(1.-shoulder);
          #else
          float amount=.36*(.65+.62*mist);
          #endif
          c=mix(c,color,amount*reflectedScene.a);
        }
        // Low sun on the ice. Break the glint with local grain and leave a
        // broad soft shadow behind the car, aligned to the scene key light.
        vec3 incident=normalize(vec3(view.x,-cameraPosition.y,view.y));
        float glint=max(0.,dot(incident,normalize(vec3(.135,-.142,-1.))));
        float sheen=pow(glint,92.)*(.44+.56*flake)+pow(glint,610.)*sparkle;
        c+=sheen*(vec3(.27,.135,.05)*mood.x+vec3(.035,.09,.11)*mood.y+vec3(.32,.175,.08)*mood.z);
        vec2 v=p-car.xy;
        vec2 shadowPoint=v+vec2(.66,.5);
        vec2 aligned=abs(vec2(dot(shadowPoint,car.zw),dot(shadowPoint,vec2(-car.w,car.z))));
        vec2 shade=max(aligned-vec2(.79,spec.x-.53),vec2(0.));
        c*=1.-(.125+.061*mood.z-.044*mood.y)*soft(shade*2.34);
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
        c+=vec3(.25,.23,.18)*soft(vec2(dist.x/(1.1+.14*max(0.,z)),(z-5.)*.092))*smoothstep(0.,1.,z);
        #endif
        vec2 tail=vec2(dist.x-.57,q.y-spec.x);
        #ifdef STREET
        vec2 tailMirror=v+view*(.78/max(cameraPosition.y,1.))+ripple*.21;
        float red=soft(vec2((abs(dot(tailMirror,car.zw))-.59)*4.64,(dot(tailMirror,vec2(-car.w,car.z))-spec.x)*1.46));
        c+=vec3(.91,.055,.016)*spec.z*red*rough;
        #endif
        float rear=soft(tail*vec2(2.4,.97))*smoothstep(-.24,.3,tail.y);
        c+=vec3(.45,-.141,-.14)*rear*spec.z*(.8+.42*flake);
        #ifdef STREET
        // A thin reflected tail glow lengthens under braking.
        float trail=soft(vec2((dist.x-.6+.09*(broken-.5))*3.65,(tail.y-1.05)*.51));
        c+=vec3(.61,.036,.029)*trail*spec.z*rough*smoothstep(-.05,.55,tail.y);
        #endif
        // Compress headlamp and streetlamp highlights without clipping.
        vec3 excess=max(vec3(0.),c-.77);
        c=min(vec3(.77),c)+excess/(1.+4.4*excess);
        // Cooler sky irradiance under the aurora, rose highlights at sunrise.
        vec3 haze=vec3(.439,.510,.686)+mood.y*vec3(-.117,-.090,-.102)+mood.z*vec3(.153,.106,.043);
        float ambient=1.-smoothstep(.58,.95,max(c.r,c.g));
        c*=1.+ambient*(mood.y*vec3(-.23,-.085,-.095)+mood.z*vec3(.19,.07,.012));
        c=mix(c,haze,1.-exp(-.000112*dot(view,view)));
        gl_FragColor=vec4(c,1.);
      }`
  })
  if(street){
    const pts=[],uv=[],tangent=[],idx=[],n=Math.ceil(track.length/1.3)
    for(let j=0;j<=n;j++){
      const s=track.length*j/n
      for(const u of [-track.width-1.2,track.width+1.2]){
        const p=track.at(s,u)
        pts.push(p.x,0,p.z);uv.push(u,s);tangent.push(Math.cos(p.h),Math.sin(p.h))
      }
      const i=2*j
      if(j<n)idx.push(i,i+1,i+2,i+2,i+1,i+3)
    }
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3))
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx)
    g.setAttribute('tangentXZ',new THREE.Float32BufferAttribute(tangent,2))
    scene.add(new THREE.Mesh(g,material))
    const {start,end,bank}=crossing
    const ground=new THREE.MeshLambertMaterial({color:0xb1c5e8})
    function patch(x1,x2,z1,z2){
      const m=new THREE.Mesh(new THREE.PlaneGeometry(x2-x1,z2-z1),ground)
      m.rotation.x=-Math.PI/2;m.position.set((x1+x2)*.5,-.07,(z1+z2)*.5);scene.add(m)
    }
    patch(-750,750,-750,-end);patch(-750,750,-start,750)
    patch(-750,-bank,-end,-start);patch(bank,750,-end,-start)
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
        float ridge=smoothstep(.59,.78,q);
        float rut=.26*exp(-550.*(q-.3)*(q-.3));

        vec3 color=mix(vec3(.048,.068,.115),vec3(.82,.89,1.),ridge);
        gl_FragColor=vec4(color,alpha*(1.-smoothstep(.75,1.,q))*(1.-.36*ridge-rut));
      }`
  })
  const mesh=new THREE.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.renderOrder=-4
  scene.add(mesh)
  let px,pz,cx,sz,power,head,total
  function reset(){
    coords.clearUpdateRanges()
    px=NaN
    head=total=0
    geometry.setDrawRange(0,0)
  }
  reset()
  function mark(x,z,c,s,strength,trackHalf){
    const distance=(x-px)**2+(z-pz)**2
    if(distance<.035)return
    if(distance<16){
      let k=head*8
      for(const wheel of [-trackHalf,trackHalf]){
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
  const info=new THREE.BufferAttribute(new Float32Array(cap*3),3).setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('position',p)
  g.setAttribute('info',info)
  const m=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{height:{value:700}},
    vertexShader:`
      attribute vec3 info;
      uniform float height;
      varying float opacity;
      varying float warm;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(info.x*height*projectionMatrix[1][1]/max(1.,-v.z),1.,180.);
        warm=info.z;
        opacity=info.y*smoothstep(1.,2.5,-v.z);
      }`,
    fragmentShader:`
      varying float opacity;
      varying float warm;
      void main(){
        vec2 q=2.*gl_PointCoord-1.;
        float a=1.-smoothstep(.01,1.,dot(q,q));
        vec3 tint=mix(vec3(.78,.868,.99),vec3(1.,.515,.39),warm);
        gl_FragColor=vec4(tint,opacity*a*a);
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
  function tick(dt,x,z,c,s,d,amount,braking){
    const rand=Math.random
    count+=Math.min(dt,.1)*amount*145
    while(count>=1){
      count--
      const side=(head%2?1:-1)
      const scatter=side*(.38+rand()*1.8)-d.slip*3.8
      const back=Math.sign(d.speed)*(rand()*3+.4)
      const e=slots[head],chunk=rand()<.46
      e.x=x+side*.82*c;e.z=z-side*.82*s;e.y=.115
      e.vx=scatter*c+back*s;e.vz=back*c-scatter*s;e.vy=.38+rand()*(chunk?3.9:1.2)
      e.life=e.max=chunk?.61:.84+rand()*.56
      e.size=chunk?.024+.045*rand():.53+.58*rand()
      e.alpha=chunk?.91:amount*.39
      e.tint=chunk?.12:braking?.87:.43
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
      info.setXYZ(i,e.size*(1.37-t),e.alpha*t,e.tint*t*t*t)
    }
    p.needsUpdate=info.needsUpdate=true
  }
  return {tick,reset}
}

export function createSnow(scene,track){
  const iceMap=ice(scene,track)
  function effects(){
    const group=new THREE.Group()
    scene.add(group)
    const trail=prints(group),plume=spray(group)
    return {group,trail,plume,reset(){trail.reset();plume.reset()}}
  }
  const live=effects()
  let preview,lastTime
  function reset(){live.reset();lastTime=undefined}
  function update(dt,d,model,braking,run,reviewTime){
    // Replay has a separate set of tracks so a scrub cannot draw a line
    // across the live road. Start a fresh strip after a jump or rewind.
    const reviewing=reviewTime!==undefined
    if(reviewing){
      preview??=effects()
      dt=reviewTime-(lastTime??reviewTime)
      if(lastTime===undefined||dt<0||dt>.13){preview.reset();dt=0}
    }
    lastTime=reviewTime
    live.group.visible=!reviewing
    if(preview)preview.group.visible=reviewing
    const {trail,plume}=reviewing?preview:live
    const s=Math.sin(d.yaw),c=Math.cos(d.yaw),{wheelbase,halfLength}=tuning(model),axle=wheelbase*.5
    const x=d.x+axle*s,z=d.z+axle*c
    const drift=Math.min(1,Math.abs(d.slip)*1.7)
    iceMap.car.value.set(d.x,d.z,c,-s)
    iceMap.spec.value.set(halfLength-.04,axle,braking?1.18:.69)
    if(track&&run){
      const gate=run.gates.find(g=>g.s>run.along-6)
      if(gate)iceMap.arch.value.set(gate.side,gate.s,gate.half,THREE.MathUtils.smoothstep(run.along-gate.s,-116,-62))
      else iceMap.arch.value.w=0
      iceMap.bayLight.value.z=run.free?0:THREE.MathUtils.smoothstep(run.along-track.length,-135,-74)
      iceMap.bayLight.value.w=run.park?.inside&&run.park.aligned?1:0
      const lights=iceMap.headlights.value
      let nearest=65
      lights.y=10000
      for(const npc of run.traffic){
        const distance=Math.abs(npc.s-run.along)
        const gap=Math.min(distance,track.length-distance)
        if(gap>=nearest)continue
        const pos=track.at(npc.s,npc.side)
        lights.set(pos.x,pos.z,Math.cos(pos.h),Math.sin(pos.h))
        nearest=gap
      }
    }
    const halfTrack=model==='W201'?.776:.813
    const pressure=braking?Math.min(.19,Math.abs(d.speed)*.014):0
    trail.mark(x,z,c,s,(track ? .085+drift*.58:.28+drift*.21)+pressure,halfTrack)
    const banks=track&&run?THREE.MathUtils.smoothstep(Math.abs(run.pos.side),track.width-2.85,track.width-1.3):0
    const intensity=track ? .078+.84*drift+.36*banks : .19+.81*drift
    plume.tick(dt,x,z,c,s,d,Math.min(1,Math.abs(d.speed)/10)*Math.min(1,intensity),braking)
  }
  return {update,reset,mirror:iceMap.mirror,resolution:iceMap.resolution}
}
