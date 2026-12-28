// Alpine Slide • metric, Y up, nose points down -Z. Geometry is batched by
// finish so the little grille slats, spokes, badges and glass cost no extra draws.
import * as THREE from 'three';

const black = 0x101520, rubber = 0x141721, gap = 0x080c14, steel = 0x71859d,
      chrome = 0xdde8ee, white = 0xfff9e8, blue = 0x1591f3, snow = 0xd5e7fc;
const blend = (a,b,t) => a.map((p,i)=>p+(b[i]-p)*t);
const bulb = 0xffe2a1;
const finishes = () => ({pos:[], col:[]});

function builder(){
  let batch = finishes();
  const use = b => batch=b;
  function tri(col,a,b,c){
    const tint = col instanceof THREE.Color ? col : new THREE.Color(col);
    batch.pos.push(...a,...b,...c);
    for(let i=0;i<3;i++) batch.col.push(tint.r,tint.g,tint.b);
  }
  function quad(col,a,b,c,d){tri(col,a,b,c);tri(col,c,d,a)}
  function solid(col,top,bottom){
    for(let i=0;i<top.length;i++){
      const j=(i+1)%top.length;
      quad(col,top[i],top[j],bottom[j],bottom[i]);
      if(i>0 && j) {
        tri(col,top[0],top[j],top[i]);
        tri(col,bottom[0],bottom[i],bottom[j]);
      }
    }
  }
  function box(col,x,y,z,w,h,d){
    const face = v => [[x-w/2,v,z-d/2],[x+w/2,v,z-d/2],[x+w/2,v,z+d/2],[x-w/2,v,z+d/2]];
    solid(col,face(y+h/2),face(y-h/2));
  }
  // Small cylinders and rods can be arbitrarily oriented.
  function rod(col,a,b,r,n=8,r2=r){
    const u = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
    const v = new THREE.Vector3(Math.abs(u.y)>.9?1:0,Math.abs(u.y)>.9?0:1,0).cross(u).normalize();
    const w = new THREE.Vector3().crossVectors(u,v);
    const circle=(p,s)=>Array.from({length:n},(_,i)=>{
      const t=i*Math.PI*2/n;
      return new THREE.Vector3(...p).addScaledVector(v,s*Math.cos(t)).addScaledVector(w,s*Math.sin(t)).toArray();
    });
    solid(col,circle(a,r),circle(b,r2));
  }
  function line(col,pts,r,n=5){for(let i=1;i<pts.length;i++)rod(col,pts[i-1],pts[i],r,n)}
  function mesh(parent,data,material){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(data.pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(data.col,3));
    g.computeVertexNormals();
    const object = new THREE.Mesh(g,material);
    parent.add(object);
    return object;
  }
  return {use,tri,quad,box,rod,line,mesh};
}

function numberPlate(parent,sedan,z){
  const canvas=document.createElement('canvas');
  canvas.width=416; canvas.height=96;
  const c=canvas.getContext('2d');
  c.fillStyle='#eff4e8'; c.fillRect(0,0,416,96);
  c.fillStyle='#1459af'; c.fillRect(0,0,49,96);
  c.fillStyle='#ffda76';
  for(let i=0;i<12;i++){
    const t=i*Math.PI/6;
    c.fillRect(23+14*Math.cos(t),23+14*Math.sin(t),3,3);
  }
  c.fillStyle='white'; c.font='bold 32px sans-serif'; c.fillText('D',13,80);
  c.fillStyle='#12151e'; c.font='900 84px Arial, sans-serif';
  c.fillText(sedan?'M   E 340':'M   E 300',61,78,342);
  for(const y of [31,63]){
    c.fillStyle=y===31?'#e4b043':'#35699a';
    c.beginPath(); c.arc(146,y,12,0,Math.PI*2); c.fill(); c.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(.512,.118),new THREE.MeshBasicMaterial({map:tex}));
  plate.position.set(0,.572,z); parent.add(plate);
}

export function createCar(model='E30',color='#c02726'){
  const sedan = model==='E34', L = sedan?2.32:2.14, axle=sedan?1.39:1.28;
  const group=new THREE.Group(), body=new THREE.Group();
  group.add(body);
  const {use,tri,quad,box,rod,line,mesh}=builder();
  const metal=finishes(), lamps=finishes(), brakeLights=finishes(), rim=finishes();
  const paint=new THREE.Color(color), highlight=paint.clone().lerp(new THREE.Color(0xf0f5ff),.17),
        shade=paint.clone().multiplyScalar(.53);
  const lit=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,specular:0x404857,shininess:40});
  const glowing=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  const brakeMat=glowing.clone();
  use(metal);
  const sides=[-1,1];
  const H=sedan?1.395:1.355, front=sedan?-.99:-.89, rear=sedan?1.62:1.55;
  const crownFront=sedan?-.35:-.29, crownRear=sedan?1.02:.82;
  const shoulder=z=>.898-.085*Math.max(0,(Math.abs(z)-L+.36)/.36);
  const belt=z=>.812+.026*z/L;
  const width=z=>shoulder(z)+.017;
  box(gap,0,.406,0,1.395,.44,2*L-.08);
  // Folded side panels with open wheel arches.
  const cuts=[-L,-L+.18,-L+.36,front,0,rear,L-.36,L-.18,L];
  for(const p of [-axle,axle]) for(let j=0;j<=18;j++)cuts.push(p-.393*Math.cos(j*Math.PI/18));
  cuts.sort((a,b)=>a-b);
  const arch=z=>.328+Math.sqrt(Math.max(0,.393**2-(Math.abs(z)-axle)**2));
  for(const s of sides){
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1], b=cuts[i];
      const under=Math.abs(Math.abs((a+b)/2)-axle)<.393;
      function section(z){
        const y=under?arch(z):.16, w=width(z);
        const point=(x,h)=>[s*(w+x),Math.max(y,h),z];
        return [point(-.014,.16),point(.012,.22),point(-.006,.30),point(0,.43),
                point(.004,.46),point(0,.49),point(.005,.695),point(-.017,belt(z)-.023),point(-.07,belt(z))];
      }
      const p=section(a), q=section(b);
      const tones=[shade,paint,paint,black,black,paint,paint,highlight];
      for(let j=0;j<tones.length;j++)quad(tones[j],p[j],q[j],q[j+1],p[j+1]);
      if(under){
        quad(black,p[0],q[0],[s*.68,q[0][1],b],[s*.68,p[0][1],a]);
      }
      quad(paint,p[8],q[8],[0,belt(b),b],[0,belt(a),a]);
    }
    for(const z of [-axle,axle]){
      const ring=(j,r,x)=>[x*s,.328+r*Math.sin(j*Math.PI/18),z+r*Math.cos(j*Math.PI/18)];
      for(let j=0;j<18;j++){
        quad(shade,ring(j,.383,.951),ring(j+1,.383,.951),ring(j+1,.383,.84),ring(j,.383,.84));
        quad(paint,ring(j,.383,.951),ring(j+1,.383,.951),ring(j+1,.417,.947),ring(j,.417,.947));
        quad(paint,ring(j,.417,.947),ring(j+1,.417,.947),ring(j+1,.455,.898),ring(j,.455,.898));
      }
      for(const d of sides)box(paint,.922*s,.244,z+d*.403,.047,.167,.042);
    }
    box(paint,.92*s,.202,0,.048,.099,2*axle-.81);
    box(black,.928*s,.151,0,.032,.023,2*axle-.80);
    box(steel,.919*s,.461,0,.01,.012,2*axle-.85);
    // Coach lines, cutlines and inset door handles.
    line(highlight,[[-L+.21,.717],[-L+.36,.719],[L-.36,.754],[L-.21,.756]].map(([z,y])=>[s*(width(z)+.007),y,z]),.006);
    for(const z of (sedan?[-.865,.27,1.2]:[-.815,.516])){
      line(shade,[[.898*s,belt(z)-.025,z],[.925*s,.695,z],[.918*s,.502,Math.min(z,axle-.446)],
                  [.916*s,.253,Math.min(z,axle-.47)]],.005);
    }
    for(const z of (sedan?[.112,1.014]:[.35])){
      box(black,.923*s,.665,z,.018,.052,.195);
      box(steel,.935*s,.675,z,.013,.014,.168);
    }
    box(black,.934*s,.585,-axle+.395,.021,.055,.106);
    box(0xfda23b,.945*s,.585,-axle+.395,.015,.033,.086);
    rod(black,[.821*s,.867,front+.16],[1.024*s,.922,front+.22],.031);
    box(black,1.04*s,.94,front+.232,.192,.106,.103);
    box(paint,1.04*s,.952,front+.201,.199,.088,.101);
    box(steel,1.04*s,.943,front+.286,.17,.076,.009);
    // Raised hood ridges.
    line(highlight,[[.395*s,belt(-L)+.004,-L+.044],[.552*s,belt(front)+.004,front]],.009);
    line(shade,[[.719*s,belt(-L)+.004,-L+.044],[.805*s,belt(front)+.004,front]],.004);
  }
  // Window greenhouse, with a kink at the trailing edge of the side glass.
  const glassLow=0x142338, glassHigh=0x364a64;
  for(const s of sides){
    const side=(z,t)=>[s*(.847-.159*t),belt(z)+(H-.027-belt(z))*t,z];
    const a=side(front,0), b=side(crownFront,1), c=side(crownRear,1), d=side(rear,0);
    quad(paint,a,b,c,d);
    const poly=(pts,col,x)=>{const v=pts.map(([z,t])=>{const p=side(z,t); p[0]+=s*x;return p});
      for(let i=2;i<v.length;i++)tri(col,v[0],v[i-1],v[i]); return v};
    const p=poly([[front+.071,.04],[crownFront+.012,.965],[crownRear-.075,.965],[rear-.252,.25],[rear-.42,.04]],black,.01);
    line(chrome,[...p,p[0]],.009);
    const split=sedan?.24:.464;
    poly([[front+.16,.112],[crownFront+.042,.898],[split,.898],[split,.112]],glassLow,.014);
    poly([[split+.076,.112],[split+.076,.898],[crownRear-.123,.898],[rear-.34,.267],[rear-.44,.112]],glassLow,.014);
    poly([[front+.4,.17],[crownFront+.048,.892],[crownFront+.212,.892],[front+.558,.17]],glassHigh,.02);
    line(black,[[.848*s,belt(front),front],[.848*s,belt(rear),rear]],.013);
    line(highlight,[[.688*s,H-.027,crownFront],[.688*s,H-.027,crownRear]],.012);
  }
  box(paint,0,H-.018,(crownRear+crownFront)/2,1.376,.047,crownRear-crownFront);
  for(const end of sides){
    const near=end<0?front:rear, top=end<0?crownFront:crownRear;
    const at=(u,t,h=0)=>[u*(.847-.159*t),belt(near)+(H-.027-belt(near))*t+h,near+(top-near)*t];
    const pane=(col,w,t0,t1,h)=>quad(col,at(-w,t0,h),at(w,t0,h),at(w,t1,h),at(-w,t1,h));
    pane(paint,1,0,1,0);
    pane(black,.941,.028,1,.005);
    pane(glassLow,.904,.077,.942,.01);
    pane(glassHigh,.904,.739,.942,.011);
    for(const s of sides)line(chrome,[at(s*.94,.03,.01),at(s*.94,.99,.01)],.008);
    if(end>0){
      for(let i=0;i<9;i++)line(0x465065,[at(-.879,.13+i*.084,.015),at(.879,.13+i*.084,.015)],.0023,3);
      // Festoon wire and tiny colored Christmas bulbs along the rear window.
      const cord=Array.from({length:21},(_,i)=>at(.88*(i/10-1),.767+.15*(i/10-1)**2,.033));
      line(black,cord,.007);
      for(const [i,[x,y,z]] of cord.entries()){
        use(lamps);
        rod([0xff5544,bulb,0x64ffe1,bulb][i%4],[x,y,z],[x,y+.015,z+.023],.020,7,.013);
      }
      use(metal);
    }else for(const s of sides)line(black,[at(s*.78,.128,.025),at(s*.02,.079,.025)],.012);
  }
  // Front apron, bumper strips, grille and four round headlamps.
  for(const e of sides){
    box(paint,0,(belt(e*L)+.153)/2,e*(L-.025),1.66,belt(e*L)-.162,.05);
    box(paint,0,.318,e*(L-.008),1.711,.214,.107);
    box(black,0,.434,e*(L+.012),1.734,.074,.096);
    box(steel,0,.462,e*(L+.06),1.676,.011,.008);
    box(black,0,.166,e*L,1.697,.062,.071);
    // Roundel
    const y=belt(L*e)-.056, z=e*(L+.016);
    rod(black,[0,y,z-e*.024],[0,y,z],.05,20);
    for(let i=0;i<20;i++){
      const pt=j=>[.033*Math.cos(j*Math.PI/10),y+.033*Math.sin(j*Math.PI/10),z+e*.002];
      tri(i%10<5?white:blue,[0,y,z+e*.002],pt(i),pt(i+1));
    }
  }
  box(gap,0,.61,-L-.006,1.64,.249,.024);
  box(gap,0,.302,-L-.058,.815,.125,.016);
  for(let i=-4;i<=4;i++)box(black,0,.611+i*.022,-L-.02,1.615,.009,.012);
  for(const s of sides){
    box(chrome,.089*s,.618,-L-.028,.165,.205,.035);
    box(gap,.089*s,.618,-L-.049,.142,.179,.011);
    for(let j=0;j<6;j++)box(0x303339,s*(.032+j*.023),.618,-L-.058,.008,.177,.011);
    for(const x of [.437,.677]){
      const disk=(col,r,w,d)=>rod(col,[s*x,.613,-L-w],[s*x,.613,-L-d],r,24);
      disk(steel,.114,.021,.04);
      use(lamps); disk(bulb,.098,.04,.047); disk(white,.074,.047,.05); use(metal);
    }
    box(black,.616*s,.295,-L-.054,.31,.094,.02);
    use(lamps);
    box(white,.599*s,.297,-L-.068,.232,.059,.012);
    box(0xff923e,.695*s,.434,-L-.062,.212,.05,.018);
    use(metal);
    // Segmented rear lenses with narrow black seals and smoked prism ribs.
    const x=sedan?.552:.579, w=sedan?.536:.49;
    box(black,x*s,.603,L+.008,w+.028,.222,.046);
    box(0x841121,x*s,.602,L+.033,w,.192,.012);
    use(brakeLights);
    box(0xff2718,x*s,.558,L+.042,w-.016,.087,.014);
    box(0xff291c,x*s,.651,L+.042,w-.021,.076,.014);
    use(lamps);
    box(0xff9b30,(x+w/2-.075)*s,.651,L+.054,.137,.072,.012);
    use(metal);
    box(0xefe2c9,(x-w/2+.063)*s,.651,L+.054,.104,.072,.012);
    for(let i=1;i<=6;i++)box(0x711322,(x-w/2+i*w/7)*s,.552,L+.051,.004,.077,.006);
    box(0x791624,x*s,.558,L+.052,w,.005,.004);
    box(black,x*s,.602,L+.052,w,.008,.005);
    box(0x980d13,.788*s,.339,L+.049,.097,.03,.013);
    rod(steel,[-.54+s*.052,.174,L-.12],[-.54+s*.052,.174,L+.075],.046,16);
    rod(gap,[-.54+s*.052,.174,L+.075],[-.54+s*.052,.174,L+.078],.037,16);
    if(!sedan)box(paint,.675*s,.889,L-.182,.071,.135,.165);
  }
  // Three stripe trunk insignia and ducktail / raised wing.
  for(let i=0;i<3;i++){
    const x=.507+i*.026;
    quad([0x56c2fc,0x3847cc,0xe12736][i],[x,.732,L+.009],[x+.022,.732,L+.009],
       [x+.041,.774,L+.009],[x+.019,.774,L+.009]);
  }
  box(chrome,.633,.753,L+.01,.075,.032,.011);
  box(black,0,.576,L+.008,.576,.158,.04);
  box(shade,0,.679,L+.011,.43,.034,.053);
  numberPlate(body,sedan,L+.03);
  box(paint,0,sedan?.859:.958,L-.155,sedan?1.563:1.796,.048,sedan?.102:.223);
  box(shade,0,sedan?.842:.939,L-(sedan?.102:.043),sedan?1.559:1.796,.015,.009);
  use(brakeLights);
  box(0xff2f21,0,.855,rear-.018,.333,.032,.036);
  use(metal);
  // A few patches of powder collected along the edges of the sheet metal.
  const fract=i=>Math.sin(i*19.87)*.5+.5;
  for(let i=0;i<46;i++){
    const z=crownFront+(.01+.98*fract(i*2.198))*(crownRear-crownFront);
    box(snow,(i%2?1:-1)*(.48+.16*fract(i*3.16)),H+.008,z,.018+.055*fract(i),.009,.046);
    if(i<20)box(snow,(i%2?1:-1)*.73*fract(i*1.28),belt(rear)+.012,rear+.028,.043,.013,.019+.032*fract(i));
  }
  mesh(body,metal,lit);
  mesh(body,lamps,glowing);
  mesh(body,brakeLights,brakeMat);

  // Build one wheel and instance its geometry on each spindle.
  use(rim);
  const disc=(col,r,a,b,r2=r)=>rod(col,[a,0,0],[b,0,0],r,32,r2);
  disc(rubber,.337,-.108,.103);
  disc(rubber,.337,.103,.132,.298);
  disc(black,.272,.132,.135);
  disc(chrome,.247,.135,.143);
  disc(steel,.233,.143,.145);
  disc(0x2a323d,.218,.145,.147);
  disc(steel,.174,.147,.149);
  disc(black,.165,.149,.151);
  const polar=(t,r,x)=>[x,r*Math.cos(t),r*Math.sin(t)];
  const count=sedan?5:16;
  for(let i=0;i<count;i++){
    const t=i*Math.PI*2/count;
    if(sedan){
      quad(chrome,polar(t-.45,.057,.174),polar(t+.45,.057,.174),polar(t+.28,.226,.155),polar(t-.12,.226,.155));
    }else{
      for(const s of sides)rod(i%2?chrome:0xb6c2ca,polar(t,.066,.167),polar(t+s*.238,.226,.151),.010,5);
    }
  }
  disc(chrome,.084,.152,.171);
  disc(black,.043,.171,.175);
  disc(blue,.029,.175,.177);
  const wheels=[];
  for(const s of sides)for(const end of sides){
    const hub=new THREE.Group();
    hub.position.set(.813*s,.337,axle*end);
    hub.scale.x=s;
    group.add(hub);
    const wheel=wheels.length?wheels[0].wheel.clone():mesh(hub,rim,lit);
    if(wheels.length)hub.add(wheel);
    wheels.push({hub,wheel,front:end===-1});
  }
  function update(dt,speed,steer,brake,slip){
    const f=1-Math.exp(-10*dt);
    for(const {hub,wheel,front} of wheels){
      wheel.rotation.x-=speed*dt/.337;
      if(front)hub.rotation.y=-steer*.468;
    }
    brakeMat.color.setScalar(brake?2.6:.83);
    const roll=THREE.MathUtils.clamp((steer*.021+slip*.037)*Math.abs(speed)/14,-.042,.042);
    body.rotation.z+=(roll-body.rotation.z)*f;
    body.rotation.x+=((brake&&speed>1?-.026:0)-body.rotation.x)*f;
  }
  update(0,0,0,false,0);
  return {group,update};
}
