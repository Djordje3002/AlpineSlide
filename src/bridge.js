import * as T from 'three'

// The opening tangent crosses a river before the first drift zone.
// Only the deck bridges the gap between the two snow-covered banks.
export const crossing={start:18,end:82,bank:56}
// Instanced foliage, brass bells and velvet ribbon. The bow projects out
// toward the approaching car so the silhouette reads even under backlight.
export function wreath({put,bulb,bright},x,y,z,r){
  for(let j=0;j<16;j++){
    const a=Math.PI*j/8
    const u=x+Math.cos(a)*r,v=y+Math.sin(a)*r
    put('bank',j%2?0x0a553b:0x14724e,u,v,z,r*.39,r*.31,r*.36,a+.93)
    if(j%2===0){
      put('bank',j%4?0xef3624:0xffbd4d,u,v,z+r*.29,r*.16,r*.16,r*.16,0,0,0,bright)
      bulb(u,v,z+r*.45,j%4?0xff6a47:0xffc886,r*1.27)
    }
  }
  for(const a of [-1,1]){
    put('bank',0xd81831,x+r*.39*a,y-r,z+r*.37,.47*r,.33*r,.19*r,.28*a)
    put('box',0xac1221,x+r*.23*a,y-r*1.37,z+r*.35,.25*r,.69*r,.11*r,.41*a)
  }
  put('ball',0xffaf32,x,y-r,z+r*.52,r*.185,r*.185,r*.165)
  put('box',0xc79c42,x,y+r*.75,z,r*.044,r*.5,r*.05)
  put('pine',0xffc74e,x,y+r*.3,z,r*.31,r*.56,r*.31,0,0,0,bright)
  put('bank',0xaf5720,x,y,z,.11*r,.11*r,.11*r)
}

export function bridge(track,kit){
  const {scene,world,put,bulb,white,iron,bright,pool,painting,tree}=kit
  const {start,end,bank}=crossing,mid=(start+end)/2,L=end-start
  const w=track.width+.75,id=track.id
  const steel=[0xb42b23,0x238a95,0xc36b24][id]
  const gold=0xffbd49
  const stone=[0x52627d,0x687893,0x425571,0x7788a2]
  // Entry and exit towers sit outside the curb on stone abutments.
  function tower(a,s){
    const x=a*(w+.96),cap=id===1?7.3:5.35
    put('box',iron,x,cap*.5-1.8,-s,1.58,cap+3.6,1.67)
    for(let n=0;n<11;n++){
      const h=cap/11
      put('box',stone[(n+(a>0?1:0))%4],x,(n+.5)*h,-s,1.76,h-.026,1.82)
      put('box',iron,x+(n%2?.28:-.32),(n+.5)*h,.915-s,.025,h,.015)
    }
    for(const y of [.4,cap-1.6,cap]){
      put('box',0x324660,x,y,-s,1.96,.29,2.02)
      put('box',white,x,y+.18,-s,2,.088,2.07)
    }
    put('box',iron,x,cap+.8,-s,1.23,1.36,1.23)
    put('box',0xffd082,x,cap+.84,-s,1.28,1.13,1.28,0,0,0,bright)
    for(const b of [-1,1])for(const c of [-1,1])
      put('box',iron,x+.61*b,cap+.8,-s+.61*c,.11,1.32,.11)
    put('box',iron,x,cap+1.52,-s,1.75,.2,1.75)
    put('spire',steel,x,cap+2.26,-s,1.32,1.46,1.32,0,.7854)
    put('spire',white,x,cap+2.49,-s,1.02,1.15,1.02,0,.7854)
    put('ball',gold,x,cap+3.1,-s,.15,.15,.15)
    bulb(x,cap+.81,.74-s,0xffac47,5.55)
    bulb(x-.77*a,cap+.81,-s,0xffac47,4)
    wreath(kit,x,cap-2.73,1.02-s,.64)
  }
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
    for(const s of [start,end])tower(a,s)
    const x=a*w
    // Wrapped cable running down the balustrade, and the polished brass rail.
    put('box',0xe69b44,x-a*.079,.79,-mid,.054,.067,L)
    for(let n=0;n<64;n++){
      const t=(n%8+.5)/8
      const z=-start-n-.5,y=1.05-.43*Math.sin(Math.PI*t)
      put('box',0x115637,x-a*.144,y,z,.19,.21,1.08,0,0,-.17*Math.cos(Math.PI*t))
      if(n%2===0)put('bank',n%4?0xe5281a:gold,x-a*.265,y,z,.089,.095,.092,0,0,0,bright)
    }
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
        for(const b of [-1,1]){
          put('box',iron,x-a*1.38+b*.213,4.7,-s+.221,.042,.65,.046)
          put('box',iron,x-a*1.38,4.7+b*.32,-s,.55,.064,.53)
        }
        put('bank',gold,x-a*1.38,4.27,-s,.097,.143,.097)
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
    if(j===(id===0?2:0)||j===(id===0?6:8)){
      // Double swags under each end beam. The lowest point remains
      // above the gate signs even on the lower timber bridge.
      const drop=id===1?2.48:1.22
      for(let k=-24;k<=24;k++){
        const u=k/24,dip=drop*Math.sin(Math.PI*Math.abs(u))
        const slope=-drop*Math.cos(Math.PI*u)*Math.sign(u)*Math.PI/w
        put('bank',k%2?0x136044:0x193c32,w*u,y-.34-dip,.27-s,.36,.21,.24,Math.atan(slope))
        if(k%2===0){
          const tint=k%6?0xffb145:0xf13528
          put('ball',tint,w*u,y-.54-dip,.36-s,.107,.119,.107,0,0,0,bright)
          bulb(w*u,y-.55-dip,.48-s,tint,1.34)
        }
      }
      wreath(kit,0,y-1,.69-s,id===1?1.32:1.0)
    }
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
