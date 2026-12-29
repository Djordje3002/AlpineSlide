// Centreline lengths are measured in metres. Fillets join the straight
// avenue segments tangentially, so the kerbs keep a constant offset.
// Each vertex is [x, z, turn radius]. Preserve the straight on either side
// of the timing line for approach and precision parking.
const plans=[
  // Old Town • paired doglegs through the market and a wide outside sweep.
  [
    [0,-191,53],[144,-191,53],[229,-111,48],[315,-111,44],
    [426,-214,41],[502,-123,51],[502,83,52],[376,188,49],
    [277,86,40],[186,86,42],[99,185,45],[0,185,47]
  ],
  // Lake District • a western loop, two peninsulas and the double apex home.
  [
    [0,-188,55],[-158,-188,47],[-221,-280,40],[-137,-403,70],
    [20,-355,66],[115,-424,55],[280,-424,63],[374,-305,46],
    [206,-213,37],[336,-94,50],[336,54,61],[238,180,49],
    [139,77,39],[82,192,36],[0,187,39]
  ],
  // North Pass • back-to-back climbing switchbacks and a descending slalom.
  [
    [0,-181,42],[187,-181,49],[274,-268,33],[14,-268,36],
    [-87,-385,36],[141,-385,44],[224,-458,38],[354,-458,54],
    [448,-344,39],[359,-244,42],[455,-148,35],[308,-36,42],
    [431,82,37],[366,178,43],[247,60,39],[176,183,43],
    [0,183,50]
  ]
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
    // Keep cross streets clear of the finish parking manoeuvre.
    if(len>74)junctions.push(length+len*(length===0?.6:to[0]===0&&to[1]===0?.4:.5))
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
