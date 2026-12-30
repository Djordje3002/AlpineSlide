import {streetRun,driveStreet,recover} from './street.js'
import {newRun,tick} from './events.js'

// Uninterrupted driving on closed roads or in the practice square.
// Keep scores and progress separate from the timed events.
export function newCruise(track){
  const run=track?streetRun(track):newRun(0)
  return Object.assign(run,{
    free:true, traffic:[], gates:[], time:0, bestChain:0, laps:0,
    stage:track||{name:'Village square'},remaining:Infinity
  })
}
export function stepCruise(run,d,dt,input,model){
  if(run.track){
    driveStreet(run,d,dt,input,model)
    const length=run.track.length
    if(run.along>=length||run.along<0){
      const change=run.along<0?-1:1
      run.laps+=change
      run.along-=length*change
      run.pos.along=run.along
      run.furthest=run.along
      run.collected.clear()
      run.corner=null
    }
  }else{
    d.step(dt,input,model)
    tick(run,d,dt)
    run.time+=dt
  }
  run.won=run.done=false
  run.bestChain=Math.max(run.bestChain,run.chain)
}
export function resetCruise(run,d){
  const distance=d.distance
  if(run.track){
    const time=run.time
    recover(run,d)
    run.time=time
  }else{
    d.reset()
    run.chain=0
    run.multiplier=1
  }
  d.distance=distance
  run.drifting=false
}
