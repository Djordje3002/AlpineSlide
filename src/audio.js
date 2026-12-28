// Real-time engine pulses, tyre noise and short event sounds.
export function soundEngine(){
  let ctx,level,motor,slide,crash,rpm=900,shift=0,gear=0,active=true
  const tones=[]
  function gain(target,g=0){
    const n=ctx.createGain();n.gain.value=g;n.connect(target);return n
  }
  function filter(type,freq,dest){
    const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.connect(dest);return f
  }
  function unlock(){
    if(ctx){ctx.resume();return}
    if(!(window.AudioContext||window.webkitAudioContext))return
    ctx=new (window.AudioContext||window.webkitAudioContext)()
    level=gain(ctx.destination,active?.54:0)
    motor=gain(level);slide=gain(level);crash=gain(level)
    const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
    const ch=noise.getChannelData(0)
    for(let i=0;i<ch.length;i++)ch[i]=Math.random()*2-1
    const n=ctx.createBufferSource();n.buffer=noise;n.loop=true
    n.connect(filter('bandpass',1450,slide));n.connect(filter('lowpass',320,crash));n.start()
    const lp=filter('lowpass',460,motor)
    for(const [mult,vol] of [[1,.27],[2.008,.24],[3,.11],[.5,.12],[.986,.13]]){
      const osc=ctx.createOscillator()
      osc.type=mult===1?'sawtooth':'triangle'
      osc.connect(gain(lp,vol));osc.start()
      tones.push([osc,mult])
    }
  }
  function sfx(event){
    if(!ctx||!active)return
    if(event==='hit'){
      crash.gain.cancelScheduledValues(ctx.currentTime)
      crash.gain.setValueAtTime(1.7,ctx.currentTime)
      crash.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.38)
    }
    const start={hit:115,go:660,goal:1200,select:510,finish:940,fail:300}[event]
    const osc=ctx.createOscillator(),env=gain(level)
    osc.connect(env)
    const t=ctx.currentTime,d=event==='select'?.07:.43
    osc.frequency.value=start
    osc.frequency.exponentialRampToValueAtTime(start*(event==='hit'||event==='fail'?.38:1.55),t+d*.65)
    env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(event==='hit'?.6:.19,t+.01)
    env.gain.exponentialRampToValueAtTime(.0001,t+d)
    osc.start(t);osc.stop(t+d)
  }
  const target=(n,v,r=.055)=>n.setTargetAtTime(v,ctx.currentTime,r)
  function update(dt,d,gas,running,car){
    if(!ctx)return
    const v=Math.abs(d.speed)
    const next=v>31?4:v>24?3:v>18?2:v>10?1:0
    if(next>gear)shift=.16
    shift=Math.max(0,shift-dt);gear=next
    rpm+=(Math.min(7200,880+(gas?940:0)+[382,230,177,138,115][gear]*v+Math.abs(d.slip)*1270)-rpm)*(1-Math.exp(-dt*9))
    for(const [o,m] of tones)target(o.frequency,m*rpm*(car==='E30'?2:3)/60,.04)
    target(motor.gain,running?(shift?.07:gas?.49:.22):0)
    target(slide.gain,running?Math.min(1,v/9)*(.025+Math.abs(d.slip)*.46):0)
  }
  return {unlock,sfx,update,enable(on){active=on;if(level)target(level.gain,on?.54:0)}}
}
