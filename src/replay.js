import {clamp,wrap} from './routes.js'

// Keep a rolling twelve seconds of visual state. Never seek the live physics
// clock or mutate a gate, collision, score or vehicle in the running event.
export function createReplay(){
  const frames=[]
  let cursor=0,rolling=false
  const end=()=>frames.at(-1)?.time??0
  const span=()=>end()-(frames[0]?.time??0)
  function clear(){
    frames.length=0
    cursor=0;rolling=false
  }
  function record(time,d,run,brake,pose){
    const last=frames.at(-1)
    if(last&&Math.hypot(d.x-last.d.x,d.z-last.d.z)>7)clear()
    else if(last&&time-last.time<1/30-.0001)return
    const {x,z,yaw,slip,speed,steer}=d
    const state=run.track?{
      track:run.track,free:run.free,along:run.along,pos:run.pos,
      parked:run.parked,parking:run.parking,park:run.park,
      gates:run.gates.map(g=>({...g})),
      traffic:run.traffic.map(({id,s,side})=>({id,s,side}))
    }:null
    frames.push({time,d:{x,z,yaw,slip,speed,steer},run:state,brake,pose})
    while(span()>12)frames.shift()
    cursor=end()
  }
  const mix=(a,b,k)=>a+(b-a)*k
  function sample(){
    const index=frames.findIndex(f=>f.time>=cursor)
    if(index<=0)return index<0?frames.at(-1):frames[0]
    const a=frames[index-1],b=frames[index]
    if(cursor===b.time)return b
    const k=(cursor-a.time)/(b.time-a.time)
    const d={...a.d}
    for(const field of ['x','z','speed','slip','steer'])d[field]=mix(d[field],b.d[field],k)
    d.yaw+=wrap(b.d.yaw-a.d.yaw)*k
    const pose={...a.pose}
    for(const key in pose)pose[key]=mix(pose[key],b.pose[key],k)
    let run=null
    if(a.run){
      const {track}=a.run
      const path=(u,v)=>mix(u,v-Math.round((v-u)/track.length)*track.length,k)
      const along=path(a.run.along,b.run.along)
      const traffic=a.run.traffic.map((p,i)=>{
        const q=b.run.traffic[i]
        return {id:p.id,s:(path(p.s,q.s)+track.length)%track.length,side:mix(p.side,q.side,k)}
      })
      run={...a.run,along,traffic,pos:track.locate(d.x,d.z,along)}
    }
    return {time:cursor,d,run,brake:a.brake,pose}
  }
  return {
    record,clear,sample,
    get duration(){return span()},
    get elapsed(){return cursor-(frames[0]?.time??0)},
    get playing(){return rolling},
    seek(seconds){
      rolling=false
      cursor=clamp((frames[0]?.time??0)+seconds,end()-span(),end())
    },
    toggle(){
      if(cursor>=end()-.001)cursor=end()-span()
      rolling=!rolling
    },
    advance(dt){
      if(!rolling)return
      cursor=Math.min(cursor+dt,end())
      if(cursor>=end())rolling=false
    }
  }
}
