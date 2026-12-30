import {cableway} from './cableway.js'
import {bridge,crossing,wreath} from './bridge.js'
import * as T from 'three'
import {gatesFor} from './precision.js'

// View-dependent, broken beacon glints on the glacial inlet. Work from the
// three actual lighthouse locations, so reflections follow every camera.
function lakeIce(grain, mood, beacons) {
  grain.colorSpace=T.NoColorSpace
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  return new T.ShaderMaterial({
    uniforms:{grain:{value:grain}, mood, lamps:{value:beacons}}, side:T.DoubleSide,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      uniform vec3 mood;
      uniform vec2 lamps[3];
      varying vec2 p;
      void main(){
        vec2 ray=p-cameraPosition.xz;
        float dist=max(.01,length(ray));
        vec2 axis=ray/dist;
        float ripple=texture2D(grain,p*vec2(.022,.046)).r-.5;
        float fleck=texture2D(grain,p.yx*vec2(.035,.088)).r-.5;
        float grazing=1.-cameraPosition.y/length(vec3(ray,cameraPosition.y));
        vec3 water=vec3(.083,.192,.287)+vec3(.129,.152,.224)*grazing;
        water+=mood.y*vec3(-.042,.044,.048)+mood.z*vec3(.214,.151,.131);
        water+=vec3(.21,.21,.275)*(ripple+.45*fleck);
        for(int k=0;k<3;k++){
          vec2 toward=lamps[k]-p;
          float u=dot(toward,vec2(-axis.y,axis.x))+ripple*3.1;
          float v=dot(toward,axis);
          float path=smoothstep(-3.,2.,v)*exp(-.055*abs(v));
          float amber=exp(-.14*u*u)+1.3*exp(-1.65*u*u);
          water+=vec3(.67,.364,.115)*path*amber*max(.09,.57+ripple*1.3+fleck*.91);
        }
        vec3 haze=vec3(.439,.51,.686)+mood.y*vec3(-.117,-.09,-.102)+mood.z*vec3(.153,.106,.043);
        gl_FragColor=vec4(mix(water,haze,1.-exp(-.00011*dist*dist)),1.);
      }`
  })
}

export function buildStreet(track,kit){
  const {scene,world,put,bulb,chalet,church,pool,tree,random,iron,white,bright,painting,air}=kit
  const {width:w,length:L,at,junctions,turns,id}=track
  const onBridge=(s,r=1)=>s>crossing.start-r&&s<crossing.end+r
  bridge(track,kit)
  for(const side of [-1,1])for(let s=crossing.start;s<=crossing.end;s+=16)
    air.lamp(side*(w-.63),4.7,-s)
  const pi=Math.PI
  const gates=gatesFor(track)
  const overhead=s=>s>65&&s<L-65&&gates.every(g=>Math.abs(g.s-s)>9)
  function place(s,u=0,angle=0){
    const p=at(s,u)
    world.makeRotationY(angle-p.h)
    world.setPosition(p.x,0,p.z)
  }
  const sign=(text,fill='#183c50',color='#fff3ce')=>new T.MeshBasicMaterial({map:painting(640,128,c=>{
    c.fillStyle=fill;c.fillRect(0,0,640,128)
    c.strokeStyle=color;c.lineWidth=5;c.strokeRect(7,7,626,114)
    c.fillStyle=color;c.font='900 74px Arial';c.textAlign='center';c.textBaseline='middle'
    c.fillText(text,320,68,590)
  })})
  const chevron=side=>new T.MeshBasicMaterial({map:painting(128,108,c=>{
    c.fillStyle='#fff0cd';c.fillRect(0,0,128,108)
    c.translate(64,54);c.scale(side,1);c.fillStyle='#ec3927'
    c.beginPath();c.moveTo(-50,-54);c.lineTo(6,-54);c.lineTo(54,0);c.lineTo(6,54)
    c.lineTo(-50,54);c.lineTo(-3,0);c.closePath();c.fill()
  })})
  const arrows=[chevron(-1),chevron(1)]
  const names=['MARKTPLATZ','SEESTRASSE','NORDPASS'].map(t=>sign(t))
  const finish=sign('ALPINE   /   SLIDE','#b52b29')
  const nearSide=(s,margin)=>junctions.some(j=>Math.abs(j-s)<margin)
  const accent=[0xb12826,0x0c7379,0x254680][id]
  const waterfront=(s,side)=>id===1&&side<0&&s>=324&&s<=600
  const district=s=>s<125||s>L-110||((s+id*104)%530<[323,134,101][id])
  const wood=0x56352c
  const stallSign=sign('NOËL   ✦   NOËL','#88272c')
  function parcel(x,y,z,r,color){
    put('box',color,x,y+r*.5,z,r,r,r)
    put('box',0xffca63,x,y+r*.508,z,r*.18,r*1.025,r*1.016)
    put('box',0xffca63,x,y+r*.508,z,r*1.016,r*1.024,r*.18)
    for(const a of [-1,1])put('bank',0xffce72,x+a*.12*r,y+r*1.09,z,.17*r,.085*r,.09*r,.48*a)
  }
  function market(s,side){
    place(s,side*(w+5.3),-side*pi/2)
    put('box',wood,0,.56,0,4.22,1.12,2.38)
    put('box',wood,0,1.64,-1.06,4.22,1.18,.2)
    put('box',0xe59643,0,1.68,-.94,3.79,.96,.06,0,0,0,bright)
    put('box',0xb67f52,0,1.14,.84,4.45,.16,1.05)
    for(const a of [-1,1]){
      put('box',wood,a*1.95,1.82,.91,.15,1.68,.15)
      put('box',0xf8d297,a*1.48,2.15,.87,.38,.42,.4,0,0,0,bright)
      bulb(a*1.48,2.14,1.12,0xffb157,2.34)
    }
    for(let i=-5;i<=5;i++){
      const x=i*.424
      put('box',i%2?0xaa1f20:0xffe4bd,x,2.7,0,.429,.16,3.23,0,0,.14)
      put('box',i%2?0xaa1f20:0xffe4bd,x,2.37,1.56,.429,.32,.14)
      bulb(x,2.18,1.6,0xffce72,.87)
      const tint=[0xea392b,0x26714d,0xf8ae3c][(i+5)%3]
      put('box',tint,x*.78,1.34,.82,.23,.24,.24)
      put('box',0xffd572,x*.78,1.34,.82,.06,.25,.25)
    }
    put('box',white,0,2.89,-.4,4.82,.15,2.5,0,0,.14)
    put('board',0xffffff,0,2.77,1.66,2.55,.51,1,0,0,0,stallSign)
    pool(0,1.6,6,6)
    for(let i=0;i<4;i++){
      const x=i*1.03-1.55
      put('box',i%2?0x94624d:0x825142,x,.59,1.2,1.01,.99,.07)
      put('box',0x573629,x,.62,1.25,1.34,.069,.06,i%2?.73:-.73)
    }
    parcel(-2.26,.04,1.67,.68,0xb90e28)
    parcel(-2.19,.72,1.64,.41,0x196651)
    parcel(-1.56,.04,1.77,.46,0x22698f)
    wreath(kit,2.01,1.78,1.36,.348)

    for(const a of [-1,1]){
      tree(3.47*a,.16,3.7)
      for(let j=0;j<10;j++)bulb(3.47*a+.67*Math.cos(j*2.6),.72+j*.18,.7,0xffc651,.73)
    }
  }
  function snowman(s,side){
    place(s,side*(w+3.22),-side*.68)
    for(const [y,r] of [[.45,.53],[1.04,.39],[1.53,.31]])put('ball',white,0,y,0,r,r,r)
    put('pole',0x19303c,0,1.81,0,.38,.055,.38)
    put('pole',0x19303c,0,1.99,0,.24,.34,.24)
    put('pole',accent,0,1.33,0,.335,.108,.335)
    put('box',accent,.17,1.13,.364,.14,.45,.043,.17)
    put('pine',0xff7523,0,1.51,.37,.066,.24,.066,0,0,pi/2)
    for(const a of [-1,1]){
      put('bank',iron,a*.11,1.61,.27,.036,.036,.036)
      put('box',wood,a*.58,1.17,0,.68,.057,.055,.56*a)
    }
  }
  // The glacial shoreline follows the outer radius of the western loop.
  if(id===1){
    const verts=[],faces=[]
    for(let i=0;i<=90;i++){
      const s=330+3*i
      for(const u of [-w-2,-w-90]){
        const p=at(s,u)
        verts.push(p.x,.013,p.z)
      }
      const j=i*2
      if(i)faces.push(j-2,j-1,j,j,j-1,j+1)
    }
    const ice=painting(512,512,c=>{
      c.fillStyle='#808080';c.fillRect(0,0,512,512)
      for(let j=0;j<1500;j++){
        c.fillStyle=j%3?'#ffffff94':'#0000009c'
        c.fillRect(random()*512,random()*512,2+random()*23,random()*1.22)
      }
    })
    const positions=[364,446,552]
    const beacons=positions.map(s=>{
      const p=at(s,-w-27)
      return new T.Vector2(p.x,p.z)
    })
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.setIndex(faces)
    scene.add(new T.Mesh(g,lakeIce(ice,air.mood,beacons)))
    for(let s=332;s<601;s+=11){
      place(s,-w-3)
      put('box',wood,0,.69,0,.16,1.44,.16)
      put('box',wood,0,1.19,0,.13,.13,14.2)
      bulb(0,1.44,0,0xffb442,1.32)
      place(s,-w-88)
      put('ball',white,0,-.2,0,14,3+random()*6,22)
      tree(3,0,13+random()*12)
    }
    for(const s of positions){
      place(s,-w-10)
      put('box',0x8e5e42,0,.4,0,14,.33,2.6)
      for(const x of [-6,0,6])for(const z of [-1.26,1.26]){
        put('pole',wood,x,.83,z,.15,1.74,.15)
        put('pole',white,x,1.73,z,.18,.09,.18)
        bulb(x,1.84,z,0xffb955,1.7)
      }
      // A life ring, tied rope and lantern in front of each landing.
      put('box',iron,4,1.09,1.14,.1,1.15,.11)
      for(let j=0;j<16;j++){
        const a=j*pi/8
        put('box',j%4===0?white:0xf54316,4+.37*Math.cos(a),1.31+.37*Math.sin(a),1.27,.168,.152,.13,a)
      }
      for(let j=0;j<8;j++){
        const u=(j+.5)/8
        put('box',0xdaa260,u*6,1.51-.26*Math.sin(u*pi),1.26,.8,.055,.061,-.14*Math.cos(u*pi))
      }
      place(s,-w-27)
      for(const [y,r,tint] of [[3.6,1.7,white],[6.6,1.71,accent],[9.6,1.72,white]])put('pole',tint,0,y,0,r,3,r)
      put('pole',iron,0,11.24,0,2.15,.29,2.15)
      put('pole',0xffcf73,0,12.04,0,1.29,1.36,1.29,0,0,0,bright)
      put('bank',white,0,.27,0,9,2.52,8)
      put('pine',accent,0,13.45,0,2.25,1.72,2.25)
      for(let a=0;a<6;a++)bulb(Math.sin(a*pi/3)*1.36,12.04,Math.cos(a*pi/3)*1.36,0xffb450,4)
    }
  }
  const lift = id === 2 && cableway(track,kit,
    [184,482,762,1182,1518,1946,2290].filter(overhead))
  // Cross streets are closed to traffic for the event.
  for(const [i,j] of junctions.entries()){
    for(const side of [-1,1]){
      place(j,side*(w+14))
      put('box',0x425163,0,-.059,0,27.6,.1,8)
      for(let q=-12;q<=12;q+=4)put('box',0xd7d9e2,q,.002,0,2,.01,.11)
      for(const z of [-4.4,4.4])put('box',white,0,.073,z,28,.26,.82)
      place(j,side*(w+1.1))
      for(let q=-3;q<=3;q++){
        put('box',q%2?0xcd372b:0xf1efdc,0,.39,q,.54,.78,.94)
        put('box',white,0,.795,q,.59,.08,.96)
      }
      place(j+5.2,side*(w+.75))
      put('pole',iron,0,1.86,0,.059,3.72,.059)
      put('board',0xffffff,0,3.38,.07,2.55,.51,1,0,0,0,names[(i+id)%3])
      put('box',iron,0,2.51,0,.47,1.08,.36)
      for(let k=0;k<3;k++)put('disc',k===2?0x53ff9e:0x29242c,0,2.84-.32*k,.2,.124,.124,1,0,0,0,bright)
      bulb(0,2.2,.25,0x45ffb8,1.8)
    }
  }
  for(const turn of turns){
    const dir=Math.sign(turn.k)
    for(let j=0;j<5;j++){
      place(turn.s+turn.len*(.11+j*.19),-dir*(w+.84),-dir*.56)
      put('pole',iron,0,.83,0,.064,1.66,.064)
      put('board',0xffffff,0,1.5,.07,1.17,1,1,0,0,0,arrows[dir>0?1:0])
      bulb(0,2.12,.08,0xffbc44,1.15)
    }
  }
  // Small groups at the apexes watch from behind the snowbanks.
  const coats=[0xe94b35,0x2690aa,0xffbb29,0x5c5190,0x2c7356]
  for(const t of turns){
    const side=Math.sign(t.k)
    const section=t.s+t.len*.48
    for(let k=0;k<6;k++){
      const s=section+(k-2.5)*1.22
      if(Math.abs(s-Math.round(s/22)*22)<1||nearSide(s,7))continue
      place(s,side*(w+2.28),-side*1.22)
      const jacket=coats[(t.index*2+k)%5],cap=coats[(t.index+k+3)%5]
      const h=.96+.11*Math.sin(k*2)
      for(const a of [-1,1]){
        put('box',iron,a*.125,.44,0,.18,.85,.24)
        const wave=k%2===0||a===1
        put('box',jacket,.329*a,h+(wave?.34:.079),0,.17,.55,.21,a*(wave?-.45:.46))
        put('ball',iron,.44*a,h+(wave?.61:-.14),0,.106,.118,.111)
      }
      put('box',jacket,0,h,0,.52,.64,.37)
      put('pole',white,0,h+.27,0,.269,.115,.26)
      put('ball',k%3?0xffbb8f:0xbb7754,0,h+.49,0,.2,.229,.2)
      for(const a of [-1,1])put('bank',iron,a*.078,h+.511,.182,.022,.032,.025)
      put('pole',cap,0,h+.66,0,.24,.171,.24)
      put('ball',white,0,h+.81,0,.092,.092,.092)
      if(k%2===0){
        put('box',cap,0,h+.773,.17,1.15,.17,.065)
        for(const a of [-1,1])put('box',white,a*.35,h+.773,.17,.066,.174,.072)
      }
    }
  }
  // White verges, raised pavements and amber reflectors mark the drivable edge.
  for(let s=0;s<L;s+=3){
    if(onBridge(s)||nearSide(s,4.5))continue
    for(const side of [-1,1]){
      place(s,side*(w+1.45))
      put('box',0x9eaac4,0,.036,0,1.84,.19,4.3)
      put('bank',white,0,.08,0,.94+random()*.28,.24+random()*.29,2.88)
      if(s%12===0){
        put('box',0xf0e6d9,-side*.78,.55,0,.14,1.1,.15)
        put('box',0x29314a,-side*.78,.861,0,.153,.29,.167)
        put('box',0xffac44,-side*.78,.87,.09,.094,.17,.02,0,0,0,bright)
      }
    }
  }
  let number=0
  for(let s=0;s<L-4;s+=22){
    const urban=district(s)
    if(onBridge(s,7)||nearSide(s,5.5))continue
    for(const side of [-1,1]){
      place(s,side*(w+1.7))
      put('pole',iron,0,2.68,0,.085,5.36,.085)
      put('pole',iron,0,.45,0,.164,.9,.164)
      put('box',iron,-side*.68,5.22,0,1.66,.14,.15)
      put('box',iron,-side*.5,4.94,0,1.27,.089,.085,-side*.52)
      put('box',0x2b374a,-side*1.37,5.16,0,.82,.22,.53)
      put('box',0xffd494,-side*1.37,5.02,0,.68,.09,.44,0,0,0,bright)
      bulb(-side*1.37,4.91,0,0xffb559,5.2)
      air.lamp(-side*1.37,4.91,0)
      pool(-side*1.5,0,7.5,10)
      if(urban){
        if(s%66===0){
          put('box',iron,side*.49,4.62,0,1.25,.076,.074)
          wreath(kit,side*.51,3.95,.15,.49)
          continue
        }
        put('box',side===1?accent:0x0d5948,side*.51,3.87,0,.83,1.48,.046)
        for(const y of [3.22,4.52])put('box',0xe6b459,side*.51,y,.025,.85,.036,.047)
        for(let j=0;j<3;j++)put('box',0xffe09a,side*.51,3.92,.03,.55,.047,.04,j*pi/3,0,0,bright)
      }
    }
    if(urban&&overhead(s)){
      place(s)
      for(let k=-15;k<=15;k++){
        const x=(w+1.7)*k/15,y=4.12+1.04*(k/15)**2
        const fir=s%44===0
        put('box',fir?0x114736:iron,x,y,0,.64,fir?.115:.034,fir?.115:.037,k*.016)
        if(fir&&Math.abs(k)%4===2){
          const drop=.24+.085*Math.cos(k)
          put('box',0xdaa951,x,y-drop*.5,0,.023,drop,.026)
          put('bank',Math.abs(k)%8===2?0xc31524:0xffbc59,x,y-drop,0,.118,.137,.118)
        }
        bulb(x,y-.08,0,[0xff923c,0xffead0,0xff4939,0x52ffce][(k+15)%4],1.38)
      }
    }
  }
  for(let s=0;s<L-9;s+=16){
    const urban=district(s)
    for(const side of [-1,1]){
      const inner=at(s).k*side>0
      if(onBridge(s,9)||nearSide(s,11)||(side===-1&&s===0))continue
      if(waterfront(s,side))continue
      if(id===2&&!urban&&!inner){
        place(s,side*(w+18))
        const h=10+random()*19
        put('bank',0x54617a,0,1,0,13,h,19)
        put('bank',white,0,h*.58,0,9.4,h*.51,14)
        put('bank',0x414f65,-side*8,1.1,1,4.3,7,8)
        put('bank',white,-side*8,6.24,1,3.88,2.2,6.9)
      }
      if(id===0&&((s%80===16&&side>0)||(s%96===64&&side<0))){
        market(s,side)
      }else if(urban&&(!inner||s%32===0)){
        place(s,side*(w+5+random()*1.6),-side*pi/2)
        if((s===48&&side===1)||(s===576&&side===-1))church()
        else{
          chalet(number++%24)
          if((s/16+side)%4===0)snowman(s+3,side)
        }
      }else{
        place(s,side*(w+6+random()*4))
        tree(0,0,4.7+random()*5)
        if(!urban){
          place(s,side*(w+3))
          for(let j=-2;j<=2;j++)put('box',0x4d3632,0,.65,j*3.8,.21,1.3,.19)
          for(const y of [.36,.91])put('box',0x865c42,0,y,0,.16,.18,16.8)
          put('box',white,0,1.036,0,.2,.09,16.8)
        }
      }
      if(!inner||s%32===0){
        place(s,side*(w+18+random()*10))
        tree(0,0,10+random()*8)
        tree(4+random()*3,2,6+random()*7)
      }
    }
  }
  // A finish gantry over the timing line, visible on the return straight.
  place(-62)
  for(const side of [-1,1])put('box',iron,side*(w+.32),3.35,0,.32,6.7,.32)
  put('box',iron,0,6.04,0,2*w+1,1.42,.48)
  put('board',0xffffff,0,6.05,.25,7,1.36,1,0,0,0,finish)
  put('box',white,0,6.78,0,2*w+1.16,.18,.69)
  for(let j=-13;j<=13;j++)bulb(j*.54,5.26,.12,0xffcc71,1.15)
  for(const side of [-1,1]){
    wreath(kit,side*5.55,6.15,.41,.73)
    for(let j=0;j<4;j++)parcel(side*(w+1.17+j*.58),.07,.88,.46+j*.09,j%2?0xac1630:0x217069)
  }
  return lift||undefined
}
