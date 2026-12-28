// Centreline lengths are measured in metres. Fillets join the straight
// avenue segments tangentially, so the kerbs keep a constant offset.
const plans=[
  [[0,-164,57],[206,-164,52],[206,-22,42],[366,-22,47],[366,174,61],[0,174,66]],
  [[0,-154,47],[-125,-154,45],[-125,-310,52],[162,-310,66],[162,-115,46],[327,-115,52],[327,84,42],[150,177,64],[0,177,47]],
  [[0,-155,42],[194,-155,53],[194,-285,39],[18,-285,36],[18,-400,39],[376,-400,69],[376,-206,43],[284,-98,57],[390,6,42],[310,161,48],[0,161,61]]
]
export const itineraries=[
  {name:'Old Town',goal:1,tip:'Drive with W. Tap Space as you turn.',area:'Market Street'},
  {name:'Lake District',goal:3,tip:'Lift off before the bend. Power out of it.',area:'Lake Road'},
  {name:'North Pass',goal:5,tip:'Brake early for the tight turns.',area:'Summit Road'}
]
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const heading=(a,b)=>Math.atan2(b[0]-a[0],a[1]-b[1])
const offset=(p,h,d)=>[p[0]+d*Math.sin(h),p[1]-d*Math.cos(h)]
export function route(id){
  const plan=plans[id],pieces=[],turns=[],junctions=[]
  let length=0,last=[0,0]
  function line(to){
    const len=Math.hypot(to[0]-last[0],to[1]-last[1])
    pieces.push({s:length,len,x:last[0],z:last[1],h:heading(last,to),k:0})
    if(len>74)junctions.push(length+len*.52)
    length+=len
  }
  for(let i=0;i<plan.length;i++){
    const p=plan[i],rad=p[2],a=heading(plan.at(i-1),p),b=heading(p,plan[(i+1)%plan.length])
    const delta=wrap(b-a),t=rad*Math.tan(Math.abs(delta)*.5),start=offset(p,a,-t)
    line(start)
    const len=Math.abs(delta)*rad
    const turn={s:length,len,x:start[0],z:start[1],h:a,k:Math.sign(delta)/rad,rad,index:i,end:length+len}
    turns.push(turn);pieces.push(turn)
    length+=len
    last=offset(p,b,t)
  }
  line([0,0])
  const width=id===0?7.2:6.6
  function at(distance,side=0){
    let s=distance
    if(s<0 || s>=length)s=(s%length+length)%length
    let i=0
    while(i<pieces.length-1 && pieces[i+1].s<=s)i++
    const {x,z,h,k,s:start}=pieces[i],d=s-start,a=h+k*d
    const dx=k?(Math.cos(h)-Math.cos(a))/k:d*Math.sin(h)
    const dz=k?(Math.sin(h)-Math.sin(a))/k:-d*Math.cos(h)
    return {x:x+dx+side*Math.cos(a),z:z+dz+side*Math.sin(a),h:a,k,s}
  }
  // Project onto nearby exact line and arc segments. Unwrap lap distance at zero.
  function locate(x,z,previous){
    let min=Infinity,best
    for(const p of pieces){
      const dx=x-p.x,dz=z-p.z
      const forward=dx*Math.sin(p.h)-dz*Math.cos(p.h)
      const right=dx*Math.cos(p.h)+dz*Math.sin(p.h)
      const u=clamp(p.k?Math.atan2(forward*p.k,1-right*p.k)/p.k:forward,0,p.len)
      const s=p.s+u
      const along=s+Math.round((previous-s)/length)*length
      if(Math.abs(along-previous)>length*.3)continue
      const pos=at(s)
      const dist=(x-pos.x)**2+(z-pos.z)**2
      if(dist<min){
        min=dist;best=pos;pos.along=along
        pos.side=(x-pos.x)*Math.cos(pos.h)+(z-pos.z)*Math.sin(pos.h)
      }
    }
    return best
  }
  return {...itineraries[id],length,width,id,at,locate,turns,junctions,pieces}
}
