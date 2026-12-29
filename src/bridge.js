import * as T from 'three'

// The opening tangent crosses a river before the first drift zone.
// Only the deck bridges the gap between the two snow-covered banks.
export const crossing={start:18,end:82,bank:56}
export function bridge(track,{scene,world,put,bulb,white,iron,bright,pool,painting,tree}){
  const {start,end,bank}=crossing,mid=(start+end)/2,L=end-start
  const w=track.width+.75,id=track.id
  const steel=[0xb42b23,0x238a95,0xc36b24][id]
  const gold=0xffbd49
  world.identity()
  const ice=painting(512,512,c=>{
    c.fillStyle='#173d5d';c.fillRect(0,0,512,512)
    for(let i=0;i<1600;i++){
      c.fillStyle=i%3?'#98d4e929':'#01234248'
      c.fillRect(256+256*Math.sin(42*i),i*372.331%512,3+(i%35),.32+i%4*.32)
    }
  })
  ice.wrapS=ice.wrapT=T.RepeatWrapping;ice.repeat.set(6,3)
  const water=new T.Mesh(new T.PlaneGeometry(bank*2,L),new T.MeshBasicMaterial({map:ice}))
  water.rotation.x=-Math.PI/2;water.position.set(0,-4,-mid);scene.add(water)
  put('box',iron,0,-.53,-mid,w*2+1,1,L+.1)
  for(const a of [-1,1]){
    put('box',0x485f70,0,-2.14,-mid+a*L/2,bank*2,4.12,.42)
    put('box',0x485f70,a*bank,-2.14,-mid,.52,4.12,L)
    for(let i=-6;i<=6;i++){
      if(Math.abs(i)>=2)put('bank',white,i*8.45,-.64,-mid+a*L/2,7,1.08,3.3)
      if(Math.abs(i)>2)tree(i*8.45,-mid+a*(L/2+6),8+4*Math.cos(i*5))
    }
    for(let i=-3;i<=3;i++){
      put('bank',white,bank*a,-.88,-mid+i*10,5,1.5,8)
      tree((bank+2)*a,-mid+i*10,8+4*Math.cos(i*5))
      put('bank',0xb2dcf0,a*(14+Math.abs(i)*9),-4,-mid+i*6,2.56,.26,1.27)
    }
    const x=a*w
    put('box',0x617286,x,.15,-mid,.86,.34,L)
    for(const y of [.47,.83,1.18])put('box',iron,x,y,-mid,.14,.105,L)
    put('box',white,x,1.27,-mid,.25,.12,L)
    for(let j=0;j<=64;j++){
      const s=start+j
      put('box',steel,x,.68,-s,.145,1.27,.125)
      if(j%2===0){
        put('box',gold,x-a*.08,1.12,-s,.16,.092,.175,0,0,0,bright)
        bulb(x-a*.18,1.13,-s,0xff9c38,1.34)
      }
    }
    // Bowstring ribs, a suspension span and a timber through truss.
    function beam(s,y,t,h,thick,col){
      put('box',col,x,(y+h)/2,-(s+t)/2,thick,thick,Math.hypot(t-s,h-y)+.07,0,0,Math.atan2(h-y,t-s))
    }
    function top(u){
      if(id===1)return 5+10*Math.pow(2*u-1,2)
      if(id===2)return 8.35
      return 1.3+11.7*4*u*(1-u)
    }
    for(let j=0;j<=16;j++){
      const s=start+j*4,y=top(j/16)
      if(j<16){
        const h=top((j+1)/16)
        beam(s,y,s+4,h,id===1?.18:.51,steel)
        beam(s,y+.29,s+4,h+.29,.13,white)
        if(id===2)beam(s,j%2?1:y,s+4,j%2?h:1,.29,steel)
        for(let k=0;k<4;k++)bulb(x-a*.3,y+(h-y)*k/4,-s-k,gold,1.92)
      }
      put('box',id===2?steel:iron,x,(y+1)/2,-s,.102,y-1,.102)
      if(j%4===0){
        put('box',iron,x,2.55,-s,.18,5.1,.19)
        put('box',iron,x-a*.74,5.05,-s,1.72,.12,.19)
        put('box',gold,x-a*1.38,4.7,-s,.42,.65,.42,0,0,0,bright)
        put('pine',iron,x-a*1.38,5.15,-s,.48,.32,.48)
        bulb(x-a*1.38,4.7,-s+.29,0xffb749,5)
        pool(x-a*1.5,-s,7,11)
      }
    }
  }
  for(let j=0;j<=8;j++){
    const s=start+j*8
    if(id===1&&j!==0&&j!==8||id===0&&(j<2||j>6))continue
    const y=id===1?14:id===2?8.29:1.3+11.7*4*j/8*(1-j/8)
    put('box',steel,0,y,-s,2*w+.4,.47,.42)
    put('box',white,0,y+.29,-s,2*w+.6,.15,.5)
    for(const a of [-1,1]){
      if(id===1){
        put('box',0x37788b,a*w,7.9,-s,.83,15.8,1.08)
        bulb(a*w,16,-s,0xff6230,3)
      }
      put('box',steel,a*(w-1.3),y-1.3,-s,3.68,.25,.29,-a*.7854)
    }
    for(let k=-15;k<=15;k++)bulb(w*k/15,y-.32,-s+.2,k%3?gold:0xffeee2,1.13)
  }
  for(const s of [start,end]){
    for(let k=-1;k<=1;k++)put('box',iron,0,.008,-s+.16*k,2*w-.8,.012,.08)
  }
}
