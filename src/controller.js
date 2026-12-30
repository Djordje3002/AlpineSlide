// Standard Gamepad mapping. Never let stick drift override a digital input.
function axis(value=0){
  const n=Math.max(0,Math.min(1,(Math.abs(value)-.14)/.86))
  return Math.sign(value)*n*(.6+.4*n)
}
export function createController(){
  let previous=[],connected=false
  return (pads,input)=>{
    const pad=Array.from(pads||[]).find(p=>p?.connected&&p.mapping==='standard')
    if(!pad){
      const lost=connected
      connected=false;previous=[]
      return {lost}
    }
    connected=true
    const keys=pad.buttons.map(b=>b.pressed)
    const pressed=i=>keys[i]&&!previous[i]
    const action={
      left:pressed(14),right:pressed(15),prev:pressed(4),next:pressed(5),
      confirm:pressed(0),cancel:pressed(1),camera:pressed(3),center:pressed(11),
      pause:pressed(9),reset:pressed(8),look:axis(pad.axes[2])
    }
    previous=keys
    if(!input.left&&!input.right){
      input.turn=Number(!!keys[15])-Number(!!keys[14])||axis(pad.axes[0])
    }
    if(!input.gas)input.gas=Math.max(0,((pad.buttons[7]?.value||0)-.05)/.95)
    if(!input.brake)input.brake=Math.max(0,((pad.buttons[6]?.value||0)-.05)/.95)
    if(keys[0]||keys[2])input.handbrake=true
    return action
  }
}
