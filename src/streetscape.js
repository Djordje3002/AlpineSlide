import * as T from 'three'

export function buildStreet(track,kit){
  const {world,put,bulb,chalet,church,pool,tree,random,iron,white,bright,painting}=kit
  const {width:w,length:L,at,junctions,turns,id}=track
  const pi=Math.PI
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
  // White verges, raised pavements and amber reflectors mark the drivable edge.
  for(let s=0;s<L;s+=3){
    if(nearSide(s,4.5))continue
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
    const urban=s<125||s>L-110||((s+id*104)%530< (id?135:260))
    if(nearSide(s,5.5))continue
    for(const side of [-1,1]){
      place(s,side*(w+1.7))
      put('pole',iron,0,2.68,0,.085,5.36,.085)
      put('pole',iron,0,.45,0,.164,.9,.164)
      put('box',iron,-side*.68,5.22,0,1.66,.14,.15)
      put('box',iron,-side*.5,4.94,0,1.27,.089,.085,-side*.52)
      put('box',0x2b374a,-side*1.37,5.16,0,.82,.22,.53)
      put('box',0xffd494,-side*1.37,5.02,0,.68,.09,.44,0,0,0,bright)
      bulb(-side*1.37,4.91,0,0xffb559,5.2)
      pool(-side*1.5,0,7.5,10)
      if(urban){
        put('box',side===1?0xb92a24:0x0d5948,side*.51,3.87,0,.83,1.48,.046)
        for(let j=0;j<3;j++)put('box',0xffe09a,side*.51,3.92,.03,.55,.047,.04,j*pi/3,0,0,bright)
      }
    }
    if(urban&&s>0){
      place(s)
      for(let k=-15;k<=15;k++){
        const x=(w+1.7)*k/15,y=4.12+1.04*(k/15)**2
        put('box',iron,x,y,0,.64,.03,.033,k*.016)
        bulb(x,y-.08,0,[0xff923c,0xffead0,0xff4939,0x52ffce][(k+15)%4],1.38)
      }
    }
  }
  for(let s=0;s<L-9;s+=16){
    const urban=s<125||s>L-110||((s+id*104)%530<(id?135:260))
    for(const side of [-1,1]){
      const inner=at(s).k*side>0
      if(nearSide(s,11)||(side===-1&&s===32))continue
      if(urban&&(!inner||s%32===0)){
        place(s,side*(w+5+random()*1.6),-side*pi/2)
        if((s===80&&side===1)||(s===576&&side===-1))church()
        else chalet(number++%24)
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
  place(0)
  for(const side of [-1,1])put('box',iron,side*(w+.32),3.35,0,.32,6.7,.32)
  put('box',iron,0,6.04,0,2*w+1,1.42,.48)
  put('board',0xffffff,0,6.05,.25,7,1.36,1,0,0,0,finish)
  put('box',white,0,6.78,0,2*w+1.16,.18,.69)
  for(let j=-13;j<=13;j++)bulb(j*.54,5.26,.12,0xffcc71,1.15)
  for(let j=0;j<96;j++){
    const a=j*2*pi/96
    world.makeRotationY(a);world.setPosition(115+Math.sin(a)*510,0,-95+Math.cos(a)*510)
    const h=82+random()*73
    put('pine',0x52658b,0,h*.44,0,80,h*1.13,94)
    put('pine',0xe8eeff,0,h*.83,0,27,h*.4,32)
  }
}
