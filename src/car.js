// Alpine Slide • metric, Y up, nose points down -Z. Geometry is batched by
// finish so the little grille slats, spokes, badges and glass cost no extra draws.
import * as THREE from 'three';
import {buildEvolution} from './evolution.js';
import {tuning} from './tuning.js';

const black = 0x101520, rubber = 0x141721, gap = 0x080c14, steel = 0x71859d,
      chrome = 0xdde8ee, white = 0xfff9e8, blue = 0x1591f3, snow = 0xd5e7fc;
const bulb = 0xffe2a1;
const finishes = () => ({pos:[], col:[]});

function builder(){
  let batch = finishes();
  const use = b => batch=b;
  function tri(col,a,b,c){
    const tint = col instanceof THREE.Color ? col : new THREE.Color(col);
    if(batch.paint && col instanceof THREE.Color)batch.paint.push([batch.pos.length/3,col]);
    batch.pos.push(...a,...b,...c);
    for(let i=0;i<3;i++) batch.col.push(tint.r,tint.g,tint.b);
  }
  function quad(col,a,b,c,d){tri(col,a,b,c);tri(col,c,d,a)}
  function solid(col,top,bottom){
    for(let i=0;i<top.length;i++){
      const j=(i+1)%top.length;
      quad(col,top[i],top[j],bottom[j],bottom[i]);
      if(i>0 && j) {
        tri(col,top[0],top[j],top[i]);
        tri(col,bottom[0],bottom[i],bottom[j]);
      }
    }
  }
  function box(col,x,y,z,w,h,d){
    const face = v => [[x-w/2,v,z-d/2],[x+w/2,v,z-d/2],[x+w/2,v,z+d/2],[x-w/2,v,z+d/2]];
    solid(col,face(y+h/2),face(y-h/2));
  }
  // Small cylinders and rods can be arbitrarily oriented.
  function rod(col,a,b,r,n=8,r2=r){
    const u = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
    const v = new THREE.Vector3(Math.abs(u.y)>.9?1:0,Math.abs(u.y)>.9?0:1,0).cross(u).normalize();
    const w = new THREE.Vector3().crossVectors(u,v);
    const circle=(p,s)=>Array.from({length:n},(_,i)=>{
      const t=i*Math.PI*2/n;
      return new THREE.Vector3(...p).addScaledVector(v,s*Math.cos(t)).addScaledVector(w,s*Math.sin(t)).toArray();
    });
    solid(col,circle(a,r),circle(b,r2));
  }
  function line(col,pts,r,n=5){for(let i=1;i<pts.length;i++)rod(col,pts[i-1],pts[i],r,n)}
  function mesh(parent,data,material){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(data.pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(data.col,3));
    g.computeVertexNormals();
    const object = new THREE.Mesh(g,material);
    parent.add(object);
    return object;
  }
  return {use,tri,quad,box,rod,line,solid,mesh};
}

function numberPlate(parent,registration,z,y=.572){
  const canvas=document.createElement('canvas');
  canvas.width=416; canvas.height=96;
  const c=canvas.getContext('2d');
  c.fillStyle='#eff4e8'; c.fillRect(0,0,416,96);
  c.fillStyle='#1459af'; c.fillRect(0,0,49,96);
  c.fillStyle='#ffda76';
  for(let i=0;i<12;i++){
    const t=i*Math.PI/6;
    c.fillRect(23+14*Math.cos(t),23+14*Math.sin(t),3,3);
  }
  c.fillStyle='white'; c.font='bold 32px sans-serif'; c.fillText('D',13,80);
  c.fillStyle='#12151e'; c.font='900 84px Arial, sans-serif';
  c.fillText(registration,61,78,342);
  for(const y of [31,63]){
    c.fillStyle=y===31?'#e4b043':'#35699a';
    c.beginPath(); c.arc(146,y,12,0,Math.PI*2); c.fill(); c.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(.512,.118),new THREE.MeshBasicMaterial({map:tex}));
  plate.position.set(0,y,z);
  if(z<0)plate.rotation.y=Math.PI;
  parent.add(plate);
}

// A shared low-resolution reflection probe. Cool sky, silhouetted pines
// and scattered chalet windows move across the paint as the car turns.
let winterMap
function reflectionProbe(){
  if(winterMap)return winterMap;
  const faces=[];
  for(let f=0;f<6;f++){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=128;
    const c=canvas.getContext('2d');
    const sky=c.createLinearGradient(0,0,0,128);
    sky.addColorStop(0,'#6a88b1');
    sky.addColorStop(.31,'#cbdfff');
    sky.addColorStop(.45,'#ffe4c9');
    sky.addColorStop(.48,'#223557');
    sky.addColorStop(.69,'#738da8');
    sky.addColorStop(1,'#46506a');
    c.fillStyle=f===2?'#718ebc':f===3?'#46506a':sky;
    c.fillRect(0,0,128,128);
    if(f!==2&&f!==3)for(let x=0;x<128;x+=16){
      const h=33+Math.round(13*Math.cos(.6*x+f*9));
      c.fillStyle='#1b2e4b';c.fillRect(x,h,16,70-h);
      c.fillStyle='#e0efff';c.fillRect(x,h,16,2);
      c.fillStyle='#ffd18a';
      for(let y=h+6;y<62;y+=8)for(let i=2;i<16;i+=5)c.fillRect(x+i,y,3,4);
      c.fillStyle='#fff3ba';c.fillRect(x+4,62,2,11);
    }
    faces.push(canvas);
  }
  winterMap=new THREE.CubeTexture(faces);
  winterMap.colorSpace=THREE.SRGBColorSpace;
  winterMap.needsUpdate=true;
  return winterMap;
}

// Round the reflection field across the pressed panels while retaining crisp
// seams. Use the shared probe and procedural overhead light strips instead of
// rendering a second copy of the village into a cube map every frame.
function clearCoat(material,travel,isGlass=false){
  material.customProgramCacheKey=()=>isGlass?'alpine-glass':'alpine-enamel';
  material.onBeforeCompile=shader=>{
    shader.uniforms.travel=travel;
    shader.vertexShader='varying vec3 shell; varying vec3 curvature;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', `
      #include <begin_vertex>
      shell=position;
      curvature=normalMatrix*vec3(position.x*.28, (position.y-.76)*.31, position.z*.076);
    `);
    shader.fragmentShader='uniform float travel; varying vec3 shell; varying vec3 curvature;\n'+shader.fragmentShader.replace(
      '#include <envmap_fragment>', `
      vec3 V=normalize(vViewPosition);
      vec3 N=normalize(normal+curvature);
      float edge=pow(1.-clamp(dot(V,N),0.,1.),3.);
      vec3 ray=reflect(-V,N)*mat3(viewMatrix);
      vec3 light=textureCube(envMap,envMapRotation*ray,.75).rgb;
      float height=smoothstep(.14,.89,shell.y);
      float coated=smoothstep(.016,.14,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));
      float sweep=fract((travel-shell.z+11.)/22.)-.5;
      float band=abs(sweep*4.4+ray.y*.64+shell.x*shell.x*.4-.23);
      float strip=exp(-band*8.)*.39+exp(-band*38.)*.93;
      float broad=exp(-15.*abs(abs(ray.x)-.47+.12*ray.z));
      float rolloff=.41+.59*height;
      vec3 ribbon=strip*vec3(.78,.48,.19)+broad*vec3(.14,.23,.45);
      ${isGlass?`
        float sky=smoothstep(.1,1.45,shell.y);
        vec3 base=mix(vec3(.008,.015,.038),vec3(.047,.088,.162),sky);
        outgoingLight=base+light*(.22+.4*edge)+ribbon*.72;
        outgoingLight*=.56+.44*smoothstep(.802,.934,shell.y);
      `:`
        outgoingLight*=rolloff*(.78+.26*height);
        vec3 tint=mix(vec3(1.),normalize(diffuseColor.rgb+vec3(.001)),.44);
        outgoingLight+=coated*rolloff*((light*.135+ribbon*.34)*tint+edge*(.44*light+vec3(.07,.11,.16)));
        // Occlusion under the wing, and tail-light spill on the bumper.
        float aft=smoothstep(1.84,2.,shell.z);
        float under=exp(-44.*abs(shell.y-.798));
        outgoingLight*=1.-.34*under*aft;
        float crimson=smoothstep(.19,.55,diffuseColor.r-diffuseColor.g);
        outgoingLight*=mix(vec3(1.),vec3(.92,.55,.42),crimson);
        vec2 delta=vec2(max(0.,abs(abs(shell.x)-.564)-.196),shell.y-.56);
        outgoingLight+=vec3(.29,.005,.001)*exp(-8.*length(delta))*aft;
      `}
    `);
  };
}

// Faint cold-start condensation from the twin pipes. Tiny point sprites use
// the clock on the car, so pausing also pauses the vapour.
function exhaust(group,L){
  const geo=new THREE.BufferGeometry();
  const position=[];
  for(let j=0;j<32;j++)position.push(j/32,Math.sin(53*j)*.5,(j%2-.5)*.104);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  const data=new THREE.Vector4(0,0,0,720);
  const mat=new THREE.ShaderMaterial({
    uniforms:{data:{value:data}},transparent:true,depthWrite:false,
    vertexShader:`
      uniform vec4 data;
      varying float fade;
      void main(){
        float t=fract(position.x+data.x);
        float x=-.54+position.z+t*(position.y*.45+.21*sin(8.*t+data.x*4.)-data.z);
        float y=.174+t*(.23+.24*t+.22*position.y);
        vec4 p=modelViewMatrix*vec4(x,y,${L+.09}+t*(1.06+1.2*data.y),1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp((.114+.62*t)*data.w*.5*projectionMatrix[1][1]/max(1.,-p.z),1.,155.);
        fade=.13*(1.-t)*(1.-.66*data.y)*smoothstep(0.,.06,t);
      }`,
    fragmentShader:`
      varying float fade;
      void main(){
        vec2 p=2.*gl_PointCoord-1.;
        float a=max(0.,1.-dot(p,p));
        gl_FragColor=vec4(.83,.88,.99,fade*a*a);
      }`
  });
  const mist=new THREE.Points(geo,mat);
  mist.frustumCulled=false;
  mist.onBeforeRender=r=>data.w=r.domElement.height;
  group.add(mist);
  return data;
}

// One group of additive billboards per car. They fade out edge-on and
// behind the chassis so the headlights can't show through to the rear.
function lensBloom(body,L,sedan,evo){
  const points=[],colors=[],kinds=[];
  function point(x,y,z,color,kind){
    points.push(x,y,z);colors.push(...new THREE.Color(color).toArray());kinds.push(kind);
  }
  for(const s of [-1,1]){
    for(const x of (evo?[.416,.616]:[.437,.677]))point(x*s,.615,-L-.085,0xffd088,-1);
    const x=sedan?.552:.579;
    for(let i=-1;i<=1;i++)point((x+i*.142)*s,.574,L+.088,0xff2011,1);
  }
  point(0,evo?.898:.889,evo?1.57:sedan?1.62:1.55,0xff2212,2);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setAttribute('kind',new THREE.Float32BufferAttribute(kinds,1));
  const uniforms={pixels:{value:720},brake:{value:0}};
  const mat=new THREE.ShaderMaterial({
    uniforms,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute float kind;
      uniform float pixels,brake;
      varying vec3 tint;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 axis=normalize(modelViewMatrix[2].xyz)*sign(kind);
        float facing=smoothstep(.03,.48,dot(normalize(-p.xyz),axis));
        float power=kind<0.?.73:(kind>1.?brake*.88:.39+brake*.59);
        tint=power*facing*color;
        p.z+=.064;
        gl_Position=projectionMatrix*p;
        float size=kind<0.?1.05:(kind>1.?.52:.82+.34*brake);
        gl_PointSize=clamp(size*.5*pixels*projectionMatrix[1][1]/max(.3,-p.z),1.,225.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        vec2 p=2.*gl_PointCoord-1.;
        float r=length(p*vec2(.87,1.27));
        float glow=exp(-4.2*r)+.46*exp(-44.*abs(p.y)-2.5*abs(p.x));
        gl_FragColor=vec4(tint,glow*(1.-smoothstep(.69,1.,length(p))));
      }`
  });
  const halos=new THREE.Points(geo,mat);
  halos.onBeforeRender=r=>{uniforms.pixels.value=r.domElement.height;};
  halos.renderOrder=2;body.add(halos);
  return uniforms.brake;
}

export function createCar(model='E30',color=model==='W201'?'#aebac6':'#c02726'){
  const sedan=model==='E34', evo=model==='W201', L=evo?2.18:sedan?2.32:2.14;
  const axle=tuning(model).wheelbase/2;
  const group=new THREE.Group(), body=new THREE.Group();
  group.add(body);
  const draw=builder(),{mesh}=draw;
  const paintSlots=[];
  const metal={...finishes(),paint:paintSlots},windows=finishes(),lamps=finishes();
  const brakeLights=finishes(),backLights=finishes(),rim=finishes();
  const paint=new THREE.Color(color), highlight=paint.clone().lerp(new THREE.Color(0xf0f5ff),.089),
        shade=paint.clone().multiplyScalar(.53);
  const lit=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,specular:0x596578,shininess:64});
  const enamel=lit.clone();
  enamel.envMap=reflectionProbe();enamel.combine=THREE.AddOperation;enamel.reflectivity=.086;
  const glazing=enamel.clone();glazing.shininess=102;
  const travel={value:0}, mist=exhaust(group,L);
  clearCoat(enamel,travel);clearCoat(glazing,travel,true);
  const stopGlow=lensBloom(body,L,sedan,evo);
  const glowing=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  const brakeMat=glowing.clone(),reverseMat=glowing.clone();
  const sides=[-1,1];
  const build=evo?buildEvolution:buildBMW;
  build(draw,{body,sedan,L,axle,paint,highlight,shade,metal,windows,lamps,brakeLights,backLights,rim,numberPlate});
  const shell=mesh(body,metal,enamel);
  if(evo){
    glazing.transparent=true;glazing.opacity=.71;
    glazing.depthWrite=false;glazing.forceSinglePass=true;
  }
  mesh(body,windows,glazing);
  mesh(body,lamps,glowing);
  mesh(body,brakeLights,brakeMat);
  mesh(body,backLights,reverseMat);

  // Only stamped sheet metal references the mutable paint colors. Trim,
  // the badges and all glass retain their finishes when the paint changes.
  function setPaint(hexColor){
    paint.set(hexColor);
    highlight.copy(paint).lerp(new THREE.Color(0xf0f5ff),.089);
    shade.copy(paint).multiplyScalar(.53);
    const attr=shell.geometry.getAttribute('color');
    for(const [start,c] of paintSlots){
      for(let i=start;i<start+3;i++)attr.setXYZ(i,c.r,c.g,c.b);
    }
    attr.needsUpdate=true;
  }
  const wheels=[];
  const alloy=lit.clone();
  alloy.envMap=reflectionProbe();alloy.reflectivity=.092;
  alloy.combine=THREE.MixOperation;alloy.shininess=125;
  for(const s of sides)for(const end of sides){
    const hub=new THREE.Group();
    hub.position.set((evo?.776:.813)*s,.337,axle*end);
    hub.scale.x=s;
    group.add(hub);
    const wheel=wheels.length?wheels[0].wheel.clone():mesh(hub,rim,alloy);
    if(wheels.length)hub.add(wheel);
    wheels.push({hub,wheel,front:end===-1});
  }
  let roll=0, pitch=0, rollVel=0, pitchVel=0, bob=0, bobVel=0;
  let distance=0,lastSpeed=0;
  const clamp=THREE.MathUtils.clamp;
  function update(dt,speed,steer,brake,slip,driver,preview){
    const v=Math.abs(speed);
    distance+=speed*dt;
    const odometer=preview?.distance??distance;
    travel.value=odometer%22;
    mist.y=clamp(v/22,0,1);mist.z=slip*1.9;
    mist.x=(mist.x+dt*(1.11+mist.y*1.8))%(Math.PI*200);
    for(const {hub,wheel,front} of wheels){
      wheel.rotation.x=-odometer/.337;
      if(front)hub.rotation.y=-steer*(.43-.15*clamp(v/27,0,1))+slip*.28;
    }
    const reversing=speed<-.15,stopping=brake&&!reversing;
    brakeMat.color.setRGB(stopping?2.7:.84,stopping?2.1:.68,stopping?1.8:.61);
    reverseMat.color.setRGB(reversing?1.35:.39,reversing?1.55:.43,reversing?1.8:.47);
    stopGlow.value=stopping?1:0;
    if(preview){
      body.rotation.z=preview.bank;
      body.rotation.x=preview.pitch;
      body.position.set(preview.sway,preview.bob,preview.dive);
      return;
    }
    const accel=driver?.accel??(dt>0?(speed-lastSpeed)/dt:0);
    const lateral=driver?.lateral??((steer*7+slip*12)*v/14);
    const moving=clamp(v/5,0,1);
    const rollGoal=clamp(lateral*.0024-(driver?.yawRate||0)*.002,-.042,.042)*moving;
    const pitchGoal=clamp(accel*.00165,-.024,.016);
    const road=moving*(.004*Math.sin(distance*1.87)+.006*Math.sin(distance*.76));
    // Damped sprung body, fixed contact patches. Substeps keep landings
    // well behaved at mobile frame rates and after a brief frame stall.
    for(let left=Math.min(dt,.1);left>0;){
      const h=Math.min(1/120,left);left-=h;
      rollVel+=h*(155*(rollGoal-roll)-16*rollVel);
      pitchVel+=h*(191*(pitchGoal-pitch)-18.3*pitchVel);
      bobVel+=h*(358*(road-bob)-21*bobVel);
      roll+=h*rollVel;pitch+=h*pitchVel;bob+=h*bobVel;
    }
    const clearance=Math.max(1,(Math.abs(roll)*.92+Math.abs(pitch)*axle)/.05);
    body.rotation.z=roll/clearance;
    body.rotation.x=pitch/clearance;
    body.position.set(.55*roll,bob,-.55*pitch);
    lastSpeed=speed;
  }
  update(0,0,0,false,0);
  const pose=()=>({distance,bank:body.rotation.z,pitch:body.rotation.x,
    sway:body.position.x,bob:body.position.y,dive:body.position.z});
  return {group,update,setPaint,pose};
}

function buildBMW(draw,{body,sedan,L,axle,paint,highlight,shade,metal,windows,lamps,brakeLights,backLights,rim,numberPlate}){
  const {use,tri,quad,box,rod,line}=draw;
  use(metal);
  const sides=[-1,1];
  const H=sedan?1.395:1.355, front=sedan?-.99:-.89, rear=sedan?1.62:1.55;
  const crownFront=sedan?-.35:-.29, crownRear=sedan?1.02:.82;
  const shoulder=z=>.898-.085*Math.max(0,(Math.abs(z)-L+.36)/.36);
  const belt=z=>.812+.026*z/L;
  const width=z=>shoulder(z)+.017;
  box(gap,0,.406,0,1.395,.44,2*L-.08);
  // Folded side panels with open wheel arches.
  const cuts=[-L,-L+.18,-L+.36,front,0,rear,L-.36,L-.18,L];
  for(const p of [-axle,axle]) for(let j=0;j<=18;j++)cuts.push(p-.393*Math.cos(j*Math.PI/18));
  cuts.sort((a,b)=>a-b);
  const arch=z=>.328+Math.sqrt(Math.max(0,.393**2-(Math.abs(z)-axle)**2));
  for(const s of sides){
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1], b=cuts[i];
      const under=Math.abs(Math.abs((a+b)/2)-axle)<.393;
      function section(z){
        const y=under?arch(z):.16, w=width(z);
        const point=(x,h)=>[s*(w+x),Math.max(y,h),z];
        return [point(-.014,.16),point(.012,.22),point(-.006,.30),point(0,.43),
                point(.004,.46),point(0,.49),point(.005,.695),point(-.017,belt(z)-.023),point(-.07,belt(z))];
      }
      const p=section(a), q=section(b);
      const tones=[shade,paint,paint,black,black,paint,paint,highlight];
      for(let j=0;j<tones.length;j++)quad(tones[j],p[j],q[j],q[j+1],p[j+1]);
      if(under){
        quad(black,p[0],q[0],[s*.68,q[0][1],b],[s*.68,p[0][1],a]);
      }
      quad(paint,p[8],q[8],[0,belt(b),b],[0,belt(a),a]);
    }
    for(const z of [-axle,axle]){
      const ring=(j,r,x)=>[x*s,.328+r*Math.sin(j*Math.PI/18),z+r*Math.cos(j*Math.PI/18)];
      for(let j=0;j<18;j++){
        quad(shade,ring(j,.383,.951),ring(j+1,.383,.951),ring(j+1,.383,.84),ring(j,.383,.84));
        quad(paint,ring(j,.383,.951),ring(j+1,.383,.951),ring(j+1,.417,.947),ring(j,.417,.947));
        quad(paint,ring(j,.417,.947),ring(j+1,.417,.947),ring(j+1,.455,.898),ring(j,.455,.898));
      }
      for(const d of sides)box(paint,.922*s,.244,z+d*.403,.047,.167,.042);
    }
    box(paint,.92*s,.202,0,.048,.099,2*axle-.81);
    box(black,.928*s,.151,0,.032,.023,2*axle-.80);
    box(steel,.919*s,.461,0,.01,.012,2*axle-.85);
    // Coach lines, cutlines and inset door handles.
    line(highlight,[[-L+.21,.717],[-L+.36,.719],[L-.36,.754],[L-.21,.756]].map(([z,y])=>[s*(width(z)+.007),y,z]),.006);
    for(const z of (sedan?[-.865,.27,1.2]:[-.815,.516])){
      line(shade,[[.898*s,belt(z)-.025,z],[.925*s,.695,z],[.918*s,.502,Math.min(z,axle-.446)],
                  [.916*s,.253,Math.min(z,axle-.47)]],.005);
    }
    for(const z of (sedan?[.112,1.014]:[.35])){
      box(black,.923*s,.665,z,.018,.052,.195);
      box(steel,.935*s,.675,z,.013,.014,.168);
    }
    box(black,.934*s,.585,-axle+.395,.021,.055,.106);
    box(0xfda23b,.945*s,.585,-axle+.395,.015,.033,.086);
    rod(black,[.821*s,.867,front+.16],[1.024*s,.922,front+.22],.031);
    box(black,1.04*s,.94,front+.232,.192,.106,.103);
    box(paint,1.04*s,.952,front+.201,.199,.088,.101);
    box(steel,1.04*s,.943,front+.286,.17,.076,.009);
    // Raised hood ridges.
    line(highlight,[[.395*s,belt(-L)+.004,-L+.044],[.552*s,belt(front)+.004,front]],.009);
    line(shade,[[.719*s,belt(-L)+.004,-L+.044],[.805*s,belt(front)+.004,front]],.004);
  }
  // Window greenhouse, with a kink at the trailing edge of the side glass.
  const glassLow=0x142338, glassHigh=0x364a64;
  for(const s of sides){
    const side=(z,t)=>[s*(.847-.159*t),belt(z)+(H-.027-belt(z))*t,z];
    const a=side(front,0), b=side(crownFront,1), c=side(crownRear,1), d=side(rear,0);
    quad(paint,a,b,c,d);
    const poly=(pts,col,x)=>{const v=pts.map(([z,t])=>{const p=side(z,t); p[0]+=s*x;return p});
      for(let i=2;i<v.length;i++)tri(col,v[0],v[i-1],v[i]); return v};
    const p=poly([[front+.071,.04],[crownFront+.012,.965],[crownRear-.075,.965],[rear-.252,.25],[rear-.42,.04]],black,.01);
    line(chrome,[...p,p[0]],.009);
    const split=sedan?.24:.464;
    use(windows);
    poly([[front+.16,.112],[crownFront+.042,.898],[split,.898],[split,.112]],glassLow,.014);
    poly([[split+.076,.112],[split+.076,.898],[crownRear-.123,.898],[rear-.34,.267],[rear-.44,.112]],glassLow,.014);
    poly([[front+.4,.17],[crownFront+.048,.892],[crownFront+.212,.892],[front+.558,.17]],glassHigh,.02);
    use(metal);
    line(black,[[.848*s,belt(front),front],[.848*s,belt(rear),rear]],.013);
    line(highlight,[[.688*s,H-.027,crownFront],[.688*s,H-.027,crownRear]],.012);
  }
  box(paint,0,H-.018,(crownRear+crownFront)/2,1.376,.047,crownRear-crownFront);
  for(const end of sides){
    const near=end<0?front:rear, top=end<0?crownFront:crownRear;
    const at=(u,t,h=0)=>[u*(.847-.159*t),belt(near)+(H-.027-belt(near))*t+h,near+(top-near)*t];
    const pane=(col,w,t0,t1,h)=>quad(col,at(-w,t0,h),at(w,t0,h),at(w,t1,h),at(-w,t1,h));
    pane(paint,1,0,1,0);
    pane(black,.941,.028,1,.005);
    use(windows);
    pane(glassLow,.904,.077,.942,.01);
    pane(glassHigh,.904,.739,.942,.011);
    use(metal);
    for(const s of sides)line(chrome,[at(s*.94,.03,.01),at(s*.94,.99,.01)],.008);
    if(end>0){
      for(let i=0;i<9;i++)line(0x465065,[at(-.879,.13+i*.084,.015),at(.879,.13+i*.084,.015)],.0023,3);
      // Festoon wire and tiny colored Christmas bulbs along the rear window.
      const cord=Array.from({length:21},(_,i)=>at(.88*(i/10-1),.767+.15*(i/10-1)**2,.033));
      line(black,cord,.007);
      for(const [i,[x,y,z]] of cord.entries()){
        use(lamps);
        rod([0xff5544,bulb,0x64ffe1,bulb][i%4],[x,y,z],[x,y+.015,z+.023],.020,7,.013);
      }
      use(metal);
    }else for(const s of sides)line(black,[at(s*.78,.128,.025),at(s*.02,.079,.025)],.012);
  }
  // Front apron, bumper strips, grille and four round headlamps.
  for(const e of sides){
    box(paint,0,(belt(e*L)+.153)/2,e*(L-.025),1.66,belt(e*L)-.162,.05);
    box(paint,0,.318,e*(L-.008),1.711,.214,.107);
    box(black,0,.434,e*(L+.012),1.734,.074,.096);
    box(steel,0,.462,e*(L+.06),1.676,.011,.008);
    box(black,0,.166,e*L,1.697,.062,.071);
    // Roundel
    const y=belt(L*e)-.056, z=e*(L+.016);
    rod(black,[0,y,z-e*.024],[0,y,z],.05,20);
    for(let i=0;i<20;i++){
      const pt=j=>[.033*Math.cos(j*Math.PI/10),y+.033*Math.sin(j*Math.PI/10),z+e*.002];
      tri(i%10<5?white:blue,[0,y,z+e*.002],pt(i),pt(i+1));
    }
  }
  box(gap,0,.61,-L-.006,1.64,.249,.024);
  box(gap,0,.302,-L-.058,.815,.125,.016);
  for(let i=-4;i<=4;i++)box(black,0,.611+i*.022,-L-.02,1.615,.009,.012);
  for(const s of sides){
    box(chrome,.089*s,.618,-L-.028,.165,.205,.035);
    box(gap,.089*s,.618,-L-.049,.142,.179,.011);
    for(let j=0;j<6;j++)box(0x303339,s*(.032+j*.023),.618,-L-.058,.008,.177,.011);
    for(const x of [.437,.677]){
      const disk=(col,r,w,d)=>rod(col,[s*x,.613,-L-w],[s*x,.613,-L-d],r,24);
      disk(steel,.114,.021,.04);
      use(lamps); disk(bulb,.098,.04,.047); disk(white,.074,.047,.05); use(metal);
    }
    box(black,.616*s,.295,-L-.054,.31,.094,.02);
    use(lamps);
    box(white,.599*s,.297,-L-.068,.232,.059,.012);
    box(0xff923e,.695*s,.434,-L-.062,.212,.05,.018);
    use(metal);
    // Segmented rear lenses with narrow black seals and smoked prism ribs.
    const x=sedan?.552:.579, w=sedan?.536:.49;
    box(black,x*s,.603,L+.008,w+.028,.222,.046);
    box(0x841121,x*s,.602,L+.033,w,.192,.012);
    use(brakeLights);
    box(0xff2718,x*s,.558,L+.042,w-.016,.087,.014);
    box(0xff291c,x*s,.651,L+.042,w-.021,.076,.014);
    use(lamps);
    box(0xff9b30,(x+w/2-.075)*s,.651,L+.054,.137,.072,.012);
    use(backLights);
    box(0xefe2c9,(x-w/2+.063)*s,.651,L+.054,.104,.072,.012);
    use(metal);
    for(let j=0;j<3;j++){
      const mid=(x+(j-1)*w*.304)*s;
      use(brakeLights);
      box(0xff9981,mid,.573,L+.052,w*.26,.015,.004);
      box(0xff7661,mid,.541,L+.052,w*.26,.009,.004);
      use(metal);
    }
    for(let i=1;i<=6;i++)box(0x711322,(x-w/2+i*w/7)*s,.552,L+.051,.004,.077,.006);
    box(0x791624,x*s,.558,L+.052,w,.005,.004);
    box(black,x*s,.602,L+.052,w,.008,.005);
    box(0x70101a,x*s,.498,L+.056,w,.012,.012);
    box(0x980d13,.788*s,.339,L+.049,.097,.03,.013);
    rod(steel,[-.54+s*.052,.174,L-.12],[-.54+s*.052,.174,L+.075],.046,16);
    rod(gap,[-.54+s*.052,.174,L+.075],[-.54+s*.052,.174,L+.078],.037,16);
    if(!sedan)box(paint,.675*s,.889,L-.182,.071,.135,.165);
  }
  // Three stripe trunk insignia and ducktail / raised wing.
  for(let i=0;i<3;i++){
    const x=.507+i*.026;
    quad([0x56c2fc,0x3847cc,0xe12736][i],[x,.732,L+.009],[x+.022,.732,L+.009],
       [x+.041,.774,L+.009],[x+.019,.774,L+.009]);
  }
  // Raised metal trunk lettering, rubber weather strip and lid seams.
  const badge=(pts)=>line(chrome,pts.map(([x,y])=>[x,.732+y,L+.012]),.005,6);
  badge([[.604,0],[.611,.041],[.625,.016],[.645,.041],[.638,0]]);
  badge(sedan?[[.689,.041],[.661,.041],[.658,.022],[.685,.022],[.682,0],[.654,0]]
             :[[.661,.041],[.689,.041],[.682,0],[.654,0]]);
  if(!sedan)badge([[.663,.021],[.686,.021]]);
  for(const s of sides){
    box(steel,s*.737,.732,L+.011,.13,.008,.004);
    line(shade,[[s*.754,belt(rear)+.004,rear],[s*.773,belt(L)+.004,L-.044],[s*.736,.828,L+.003]],.004);
    box(black,s*.219,.697,L+.023,.084,.027,.028);
    use(lamps);box(0xffefb1,s*.219,.683,L+.025,.066,.008,.018);use(metal);
    box(shade,s*.62,.255,L+.047,.244,.041,.008);
    for(let k=0;k<4;k++)box(black,s*(.55+k*.051),.252,L+.052,.028,.027,.008);
    box(0x5c0b15,s*.716,.336,L+.052,.161,.048,.012);
    use(lamps);box(0xea3527,s*.716,.336,L+.059,.143,.024,.008);use(metal);
  }
  for(const s of sides){
    rod(chrome,[-.54+s*.052,.174,L+.074],[-.54+s*.052,.174,L+.085],.047,18);
    rod(gap,[-.54+s*.052,.174,L+.085],[-.54+s*.052,.174,L+.088],.04,18);
    box(black,s*.816,.253,L+.024,.027,.095,.036);
  }
  box(shade,0,.811,L+.001,1.481,.009,.006);
  box(steel,0,.202,L+.045,.452,.013,.009);
  for(let j=-2;j<=2;j++)box(black,.103*j,.161,L+.028,.019,.078,.114);
  box(black,0,.576,L+.008,.576,.158,.04);
  box(shade,0,.679,L+.011,.43,.034,.053);
  numberPlate(body,sedan?'M   E 340':'M   E 300',L+.03);
  box(paint,0,sedan?.859:.958,L-.155,sedan?1.563:1.796,.048,sedan?.102:.223);
  box(shade,0,sedan?.842:.939,L-(sedan?.102:.043),sedan?1.559:1.796,.015,.009);
  // A narrow highlight on the rolled edges of the boot spoiler.
  box(highlight,0,sedan?.883:.982,L-(sedan?.106:.046),sedan?1.56:1.793,.008,.009);
  box(gap,0,.856,rear-.023,.362,.05,.037);
  use(brakeLights);
  box(0xff2f21,0,.855,rear-.018,.333,.032,.036);
  use(metal);
  // A few patches of powder collected along the edges of the sheet metal.
  const fract=i=>Math.sin(i*19.87)*.5+.5;
  for(let i=0;i<46;i++){
    const z=crownFront+(.01+.98*fract(i*2.198))*(crownRear-crownFront);
    box(snow,(i%2?1:-1)*(.48+.16*fract(i*3.16)),H+.008,z,.018+.055*fract(i),.009,.046);
    if(i<20)box(snow,(i%2?1:-1)*.73*fract(i*1.28),belt(rear)+.012,rear+.028,.043,.013,.019+.032*fract(i));
  }
  // Build one wheel and instance its geometry on each spindle.
  use(rim);
  const disc=(col,r,a,b,r2=r)=>rod(col,[a,0,0],[b,0,0],r,32,r2);
  disc(rubber,.337,-.108,.103);
  disc(rubber,.337,.103,.132,.298);
  disc(black,.272,.132,.135);
  disc(chrome,.247,.135,.143);
  disc(steel,.233,.143,.145);
  disc(0x2a323d,.218,.145,.147);
  disc(steel,.174,.147,.149);
  disc(black,.165,.149,.151);
  const polar=(t,r,x)=>[x,r*Math.cos(t),r*Math.sin(t)];
  const count=sedan?5:16;
  for(let i=0;i<count;i++){
    const t=i*Math.PI*2/count;
    if(sedan){
      quad(chrome,polar(t-.45,.057,.174),polar(t+.45,.057,.174),polar(t+.28,.226,.155),polar(t-.12,.226,.155));
    }else{
      for(const s of sides)rod(i%2?chrome:0xb6c2ca,polar(t,.066,.167),polar(t+s*.238,.226,.151),.010,5);
    }
  }
  disc(chrome,.084,.152,.171);
  disc(black,.043,.171,.175);
  disc(blue,.029,.175,.177);
  for(let j=0;j<5;j++){
    const a=j*Math.PI*.4;
    rod(black,polar(a,.062,.171),polar(a,.062,.18),.009,6);
  }
}
