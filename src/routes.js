// Centreline lengths are measured in metres. Fillets join the straight
// avenue segments tangentially, so the kerbs keep a constant offset.
// Each vertex is [x, z, turn radius]. Preserve the straight on either side
// of the timing line for approach and precision parking.
const plans=[
  // Market bridge, bakery S-turns and a winding riverside promenade.
  [
    [0,-166,71],[129,-198,119],[227,-110,95],[313,-135,97],
    [414,-235,92],[515,-127,87],[478,-12,129],[516,93,85],
    [384,196,98],[278,84,98],[190,104,92],[103,205,82],[0,163,67]
  ],
  // Quayside esses, a sweeping peninsula, then a double apex back into town.
  [
    [0,-174,76],[-143,-205,147],[-235,-287,78],[-138,-399,87],
    [5,-346,132],[125,-436,109],[242,-388,104],[351,-418,73],
    [388,-310,47],[202,-225,78],[354,-102,81],[310,-10,70],
    [345,72,67],[242,189,55],[145,81,52],[75,195,52],[0,168,39]
  ],
  // Rapid switchbacks around the granite ridges and a descending slalom.
  [
    [0,-161,66],[120,-155,95],[266,-255,46],[127,-308,65],[28,-258,94],
    [-100,-355,57],[6,-421,62],[117,-370,100],[226,-469,105],[353,-464,94],
    [455,-347,73],[350,-250,49],[462,-148,71],[314,-42,72],
    [445,76,75],[362,184,55],[241,61,63],[178,181,48],[89,147,45],[0,166,44]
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
    if(len>32&&length>0&&(to[0]!==0||to[1]!==0))junctions.push(length+len*.5)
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
  const width=[7.55,7.35,7.2][id]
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
