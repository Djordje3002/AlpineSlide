// Web Audio synthesis. One oscillator cycle is two crank revolutions.
// The dominant harmonics follow the cylinder count. Unequal pulses leave
// some of the lower orders in the exhaust, especially on the two fours.
const engines = {
  E30:  { pulses:4, idle:890, ratios:[382,230,177,138,115], cutoff:405, edge: .47, volume:.39 },
  E34:  { pulses:6, idle:760, ratios:[356,222,158,127,109], cutoff:310, edge: .32, volume:.42 },
  W201: { pulses:4, idle:945, ratios:[418,261,196,157,129], cutoff:510, edge: .67, volume:.36 }
}
function exhaustWave(ctx,{pulses,edge}){
  const real=new Float32Array(73),imag=new Float32Array(73)
  for(let i=1;i<real.length;i++){
    const order=i/pulses
    const strength=(i%pulses===0?1:i%(pulses/2)===0?.34:.067)*Math.pow(edge,order*.56)
    real[i]=strength*Math.cos(order*.9)
    imag[i]=strength*Math.sin(order*.54)
  }
  return ctx.createPeriodicWave(real,imag)
}

export function soundEngine(){
  let ctx,level,motor,slide,crash,wind,skid,exhaust,intake,air,overrun
  let rpm=900,shift=0,gear=0,active=true,selected,throttle=0,driving=false,lastPower=false
  const waves={}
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
    overrun=gain(level);wind=gain(level)
    const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
    const ch=noise.getChannelData(0)
    for(let i=0;i<ch.length;i++)ch[i]=Math.random()*2-1
    const n=ctx.createBufferSource();n.buffer=noise;n.loop=true
    skid=filter('bandpass',1450,slide)
    n.connect(skid);n.connect(filter('lowpass',320,crash))
    n.connect(filter('bandpass',210,overrun));n.connect(filter('lowpass',780,wind));n.start()
    for(const model of Object.keys(engines))waves[model]=exhaustWave(ctx,engines[model])
    air=filter('lowpass',460,motor)
    exhaust=ctx.createOscillator()
    exhaust.connect(air);exhaust.start()
    intake=ctx.createOscillator()
    intake.type='triangle'
    intake.connect(gain(air,.19));intake.start()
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
    const model=engines[car]?car:'E30',engine=engines[model]
    if(selected!==model){
      exhaust.setPeriodicWave(waves[model])
      selected=model
    }
    if(!running&&!driving)return
    const v=Math.abs(d.speed),slip=Math.abs(d.slip)
    const next=d.speed<0?0:v>31?4:v>24?3:v>18?2:v>10?1:0
    if(!driving){
      rpm=engine.idle+v*engine.ratios[next]
      throttle=0;gear=next;shift=0
    }
    if(next>gear&&!shift)shift=.15
    shift=Math.max(0,shift-dt);gear=next
    const power=gas||d.speed<-.5
    if(running&&rpm>4950&&lastPower&&throttle>.88&&!power){
      const now=ctx.currentTime
      overrun.gain.cancelScheduledValues(now)
      overrun.gain.setValueAtTime(.23,now)
      overrun.gain.exponentialRampToValueAtTime(.0001,now+.086)
    }
    lastPower=power
    throttle+=((power?1:0)-throttle)*(1-Math.exp(-dt*14))
    const targetRPM=engine.idle+throttle*960+engine.ratios[gear]*v+slip*1280
    rpm+=(Math.min(7200,targetRPM)-rpm)*(1-Math.exp(-dt*(shift?19:10)))
    const rev=rpm/120
    target(exhaust.frequency,rev,.026)
    target(intake.frequency,rev*engine.pulses*1.992,.031)
    target(air.frequency,engine.cutoff*(.48+.78*throttle+rpm/6500),.054)
    target(motor.gain,running?engine.volume*(shift?.28:.43+.57*throttle):0,.025)
    target(skid.frequency,1080+Math.min(930,710*slip+13*v))
    target(slide.gain,running?Math.min(1,v/9)*(.021+slip*.46):0)
    target(wind.gain,running?.097*Math.min(1,v*v/1490):0,.12)
    driving=running
  }
  return {unlock,sfx,update,get rpm(){return rpm},enable(on){active=on;if(level)target(level.gain,on?.54:0)}}
}
