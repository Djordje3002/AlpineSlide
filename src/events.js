// Each event is a fixed-duration score attack. The objective earns a medal,
// then the rest of the clock is yours to improve the local record.
export const stages = [
  {name:'First frost', goal:1500, time:35, objective:'Score 1,500 drift points', tip:'Hold gas and steer into a long slide.'},
  {name:'Long slide', goal:7, time:40, objective:'Hold a 7 second drift', tip:'Stay on the throttle. A hit breaks your chain.'},
  {name:'Switchback', goal:5, time:50, objective:'Link 5 alternating drifts', tip:'Slide for a second, then steer the other way.'},
  {name:'Gold rush', goal:10, time:55, objective:'Drift 10s in the gold ring', tip:'Collect drift time between the two gold lines.'},
  {name:'Midnight run', goal:12500, time:60, objective:'Score 12,500 drift points', tip:'Build a 4× chain. Tap the handbrake for angle.'}
]
export const inner=12,outer=31
export function newRun(level){
  const stage=stages[level]
  return {stage,level,remaining:stage.time,score:0,chain:0,multiplier:1,progress:0,
    loose:0, side:0, turn:0, drifting:false, done:false, won:false,zone:false}
}
export function tick(run,d,dt) {
  if(run.done)return
  const slip=Math.abs(d.slip), dir=Math.sign(d.slip)
  run.drifting=d.speed>5 && slip>.20 && d.impact<4
  const radius=Math.hypot(d.x,d.z)
  run.zone=radius>=inner && radius<=outer
  if(run.drifting){
    run.chain+=dt
    run.loose=0
    run.multiplier=Math.min(4,1+Math.floor(run.chain/2))
    run.score+=d.speed*(4+slip*8)*run.multiplier*dt
    if(run.level===2 && dir!==run.side){
      run.turn=dir*Math.max(0,run.turn*dir+dt)
      if(Math.abs(run.turn)>=1){run.side=dir; run.progress++; run.turn=0}
    }
    if(run.level===3 && run.zone)run.progress+=dt
  } else {
    run.loose+=dt
    if(run.loose>.48 || d.impact>=4){
      run.chain=run.turn=0
      run.multiplier=1
    }
  }
  if(run.level===1)run.progress=Math.max(run.progress,run.chain)
  if(run.level===0||run.level===4)run.progress=Math.floor(run.score)
  run.won=run.progress+1e-6>=run.stage.goal
  run.remaining=Math.max(0,run.remaining-dt)
  run.done=run.remaining<1e-6
  if(run.done)run.remaining=0
}
