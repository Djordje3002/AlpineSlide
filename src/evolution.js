// 190 E Evolution II. Cross sections are in metres, with the front at -Z.
// Everything uses the shared car batches, including the rims and emblems.
const black=0x121921, rubber=0x16191e, gap=0x080c12, graphite=0x323f4d
const chrome=0xe2ebf4, steel=0x7e8d9f, alloy=0xbac8d4, glass=0x162332
const sides=[-1,1], tau=Math.PI*2
const mix=(a,b,t)=>a+(b-a)*t

// A thin annulus with three diamond-section spokes. Map the local plane
// to the boot, the free-standing bonnet ornament or a rotating centre cap.
function star({quad,tri},at,r){
  const point=(a,r,h=0)=>at(Math.sin(a)*r,Math.cos(a)*r,h)
  const center=at(0,0,.065*r)
  for(let i=0;i<30;i++){
    const a=i*tau/30,b=(i+1)*tau/30
    quad(graphite,point(a,r*1.038,-.02*r),point(b,r*1.038,-.02*r),point(b,r*.836,-.02*r),point(a,r*.836,-.02*r))
    quad(chrome,point(a,r),point(b,r),point(b,.884*r),point(a,.884*r))
    quad(steel,point(a,r),point(b,r),point(b,r,-.076*r),point(a,r,-.076*r))
  }
  for(let i=0;i<3;i++){
    const a=tau*i/3,p=point(a,r*.938),left=point(a-Math.PI/3,.156*r),right=point(a+Math.PI/3,.156*r)
    tri(chrome,left,p,center);tri(alloy,right,p,center)
  }
}

export function buildEvolution(draw,parts){
  const {use,quad,tri,box,rod,line,solid}=draw
  const {body,L,axle,paint,highlight,shade,metal,windows,lamps,brakeLights,backLights,rim,numberPlate}=parts
  const front=-.982, rear=1.568, roofStart=-.267, roofEnd=.906
  const belt=z=>.846+.024*z-.064*Math.max(0,front-z)
  const width=z=>.879-.057*Math.max(0,(Math.abs(z)-1.78)/.4)**1.6
  const deckWidth=z=>Math.min(.794,width(z)-.039)
  const deck=(u,z)=>[u*deckWidth(z),belt(z)+.023*(1-u*u),z]
  const strip=(a,b,colors)=>{
    for(let j=1;j<a.length;j++)quad(colors[j-1],a[j-1],b[j-1],b[j],a[j])
  }
  // Swept octagonal sections keep the small hardware and upholstery rounded.
  function cushion(color,x,y,z,w,h,d,bevel){
    const face=(depth,b)=>{
      const a=w/2-b,k=h/2-b,r=bevel*.56
      return [[-a,-k+r],[-a+r,-k],[a-r,-k],[a,-k+r],[a,k-r],[a-r,k],[-a+r,k],[-a,k-r]]
        .map(([dx,dy])=>[x+dx,y+dy,z+depth])
    }
    const lo=face(-d/2,bevel*.52),hi=face(d/2,bevel*.52)
    const ring1=face(-d/2+bevel,0),ring2=face(d/2-bevel,0)
    for(const [a,b] of [[lo,ring1],[ring1,ring2],[ring2,hi]]){
      for(let i=0;i<8;i++){
        const j=(i+1)%8
        quad(color,a[i],a[j],b[j],b[i])
      }
    }
    for(const f of [lo,hi])for(let i=1;i<7;i++)tri(color,f[0],f[i],f[i+1])
  }
  use(metal)
  box(gap,0,.411,0,1.296,.487,2*L-.036)
  // One continuous skin from the deep sill to the shoulder. The flares
  // overlap the cutouts, leaving dark wells as the wheels steer.
  const steps=22,opening=.388
  const sections=[-L,-2.138,-2.06,-1.94,-1.78,front,0,rear,1.78,1.94,2.06,2.138,L]
  for(const a of [-axle,axle])for(let i=0;i<=steps;i++)sections.push(a-opening*Math.cos(Math.PI*i/steps))
  sections.sort((a,b)=>a-b)
  for(const s of sides){
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i],mid=(a+b)*.5
      const under=Math.abs(Math.abs(mid)-axle)<opening
      const panel=z=>{
        const bottom=under?.337+Math.sqrt(Math.max(0,opening**2-(Math.abs(z)-axle)**2)):.142
        const p=(x,y)=>[s*(width(z)+x),Math.max(y,bottom),z]
        return [p(-.012,.142),p(.014,.192),p(-.006,.248),p(0,.435),
          p(.008,.451),p(.008,.477),p(-.01,.485),p(.001,.637),
          p(-.009,belt(z)-.09),p(-.028,belt(z)-.03),deck(s,z)]
      }
      const p=panel(a),q=panel(b)
      strip(p,q,[shade,paint,shade,highlight,black,shade,paint,paint,highlight,paint])
      if(under)quad(gap,p[0],q[0],[s*.64,q[0][1],b],[s*.64,p[0][1],a])
      if(mid<front||mid>rear){
        const fold=z=>[0,.55,.61,.64,.91,1].map(u=>deck(u*s,z))
        strip(fold(a),fold(b),[paint,paint,highlight,paint,paint])
      }else quad(black,deck(0,a),deck(0,b),deck(s,b),deck(s,a))
    }
    for(const a of [-axle,axle]){
      const profile=i=>{
        const angle=Math.PI*i/steps
        const point=(r,w)=>[s*w,.337+r*Math.sin(angle),a+r*Math.cos(angle)]
        return [point(.383,.707),point(.383,.921),point(.39,.934),point(.404,.934),point(.447,.88),point(.45,.862),point(.42,.823)]
      }
      const tones=[gap,shade,paint,paint,highlight,paint]
      for(let i=0;i<steps;i++)strip(profile(i),profile(i+1),tones)
      for(const i of [0,steps]){
        const base=profile(i).map(([x,y,z])=>[x,.153,z])
        strip(profile(i),base,tones)
      }
    }
    box(paint,.902*s,.187,0,.068,.092,2*axle-.77)
    box(gap,.904*s,.137,0,.064,.017,2*axle-.77)
    box(highlight,.936*s,.227,0,.004,.009,2*axle-.786)
    box(steel,.89*s,.474,0,.004,.006,2*axle-.865)
    // Four proper doors with inset latches, sill finishers and belt seals.
    for(const z of [-.838,.212,1.18]){
      const dz=Math.min(z,axle-.459)
      line(graphite,[[.819*s,belt(z)-.003,z],[.869*s,belt(z)-.083,z],
        [.884*s,.632,z],[.878*s,.49,dz],[.888*s,.438,dz],[.882*s,.231,dz]],.0037)
    }
    for(const z of [.059,.933]){
      box(graphite,.879*s,.68,z,.016,.065,.196)
      box(black,.893*s,.683,z,.019,.041,.176)
      box(alloy,.903*s,.697,z,.005,.009,.159)
      rod(chrome,[.898*s,.68,z+.065],[.909*s,.68,z+.065],.009)
    }
    box(black,.891*s,.594,-.889,.019,.048,.092)
    use(lamps);box(0xfa8e31,.903*s,.594,-.889,.01,.031,.079);use(metal)
    line(highlight,[deck(.625*s,front),deck(.625*s,-L+.038)],.005)
    for(const [a,b] of [[-L+.011,front],[rear,L-.011]]){
      line(graphite,[a,(a+b)/2,b].map(z=>deck(s*.948,z)),.0038)
    }
  }

  // A-pillars, black B-pillars and the tapering fixed rear quarter panes.
  // The tint is translucent so the seats and dashboard have real parallax.
  const side=(s,z,t,out=0)=>[s*(.794-.145*t+out),mix(belt(z),1.311,t),z]
  const roof=(u,t)=>[u*.649,1.311+(.031+.012*Math.sin(Math.PI*t))*(1-u*u),mix(roofStart,roofEnd,t)]
  for(const s of sides){
    const panel=(color,t0,t1,z0,z1,z2,z3)=>quad(color,
      side(s,z0,t0),side(s,z1,t0),side(s,z2,t1),side(s,z3,t1))
    panel(paint,0,1,front,front+.092,roofStart+.074,roofStart)
    panel(paint,0,1,1.245,rear,roofEnd,.779)
    panel(black,0,1,front+.092,front+.133,roofStart+.107,roofStart+.074)
    panel(black,0,1,1.212,1.245,.779,.75)
    panel(black,0,1,.162,.236,.23,.156)
    panel(black,0,1,.854,.874,.696,.676)
    use(windows)
    panel(glass,0,1,front+.133,.162,.156,roofStart+.107)
    panel(glass,0,1,.236,.854,.676,.23)
    panel(glass,0,1,.874,1.212,.75,.696)
    use(metal)
    const border=[side(s,front+.098,0,.007),side(s,roofStart+.078,1,.007),
      side(s,.767,1,.007),side(s,1.24,0,.007),side(s,front+.098,0,.007)]
    line(black,border,.022)
    line(alloy,border.map(([x,y,z])=>[x+.021*s,y,z]),.005)
    line(black,[side(s,front,.012,.002),side(s,rear,.012,.002)],.014)
    // Folded roof gutters and asymmetric mirrors, with blue-grey mirrors
    // recessed on the back and a black rubber base against the doors.
    line(highlight,[side(s,front,0),...Array.from({length:9},(_,i)=>roof(s,i/8)),side(s,rear,0)],.011)
    tri(black,side(s,-.861,.034,.019),side(s,-.662,.034,.019),side(s,-.673,.269,.019))
    const w=s>0?.149:.20,x=s*(.832+w/2),h=s>0?.132:.108
    box(black,.82*s,.912,-.732,.134,.058,.108)
    cushion(black,x,.948,-.715,w+.011,h+.005,.108,.018)
    cushion(paint,x,.959,-.749,w+.012,h-.014,.092,.033)
    box(steel,x,.951,-.658,w-.019,h-.021,.011)
    box(0x9db8c9,x,.961,-.651,w-.033,h*.41,.003)
  }
  for(let row=0;row<7;row++)for(let j=-5;j<5;j++){
    const a=j/5,b=(j+1)/5
    quad(paint,roof(a,row/7),roof(b,row/7),roof(b,(row+1)/7),roof(a,(row+1)/7))
  }
  // Recessed sliding roof seam follows the pressed roof crown.
  const seam=(u,t)=>{const [x,y,z]=roof(u,t);return [x,y+.001,z]}
  for(const s of sides){
    line(graphite,Array.from({length:8},(_,i)=>seam(.716*s,.123+i*.072)),.003,4)
    line(graphite,Array.from({length:13},(_,i)=>seam(.716*(i/6-1),s<0?.123:.627)),.003,4)
  }
  for(const e of sides){
    const low=e<0?front:rear,high=e<0?roofStart:roofEnd
    const pane=(u,t,h=0)=>{
      const a=deck(u,low),b=roof(u,e<0?0:1)
      return [mix(a[0],b[0],t),mix(a[1],b[1],t)+h,mix(low,high,t)+h*e]
    }
    for(let j=-5;j<5;j++){
      const a=j/5,b=(j+1)/5
      const band=(col,t0,t1)=>quad(col,pane(a,t0),pane(b,t0),pane(b,t1),pane(a,t1))
      band(black,0,.058);band(black,.931,1)
      use(windows);band(glass,.058,.931);use(metal)
    }
    for(const s of sides){
      quad(black,pane(s,0,.002),pane(s*.949,0,.002),pane(s*.949,1,.002),pane(s,1,.002))
      line(alloy,[pane(s*.98,.008,.011),pane(s*.98,1,.011)],.005)
    }
    if(e<0){
      // Single long panoramic wiper and three hood vent banks.
      box(black,0,.858,front-.014,.167,.047,.066)
      line(black,[pane(0,.015,.013),pane(-.37,.118,.014),pane(-.629,.114,.013)],.011)
      line(black,[pane(-.89,.128,.021),pane(-.669,.124,.02),pane(-.24,.11,.019)],.008)
      for(let k=-1;k<=1;k++)for(let j=0;j<4;j++){
        const z=front-.061-.014*j
        line(graphite,[deck(.43*k-.163,z),deck(.43*k,z),deck(.43*k+.163,z)],.004,4)
      }
    }else{
      for(let j=0;j<10;j++){
        const t=.139+.074*j
        const points=Array.from({length:9},(_,i)=>pane(.228*(i-4),t,.004))
        line(0x3c414d,points,.0016,3)
      }
      box(gap,0,.913,1.546,.383,.054,.065)
      use(brakeLights);box(0xff3622,0,.912,1.581,.345,.026,.015);use(metal)
    }
  }
  // Headrests, bolsters, dashboard, wheel, overhead mirror and rear bench.
  box(black,0,.847,-.693,1.47,.125,.396)
  box(black,-.37,.919,-.603,.413,.087,.26)
  for(const s of sides){
    const x=.379*s
    cushion(black,x,.869,.204,.466,.255,.116,.053)
    box(0x2b3441,x,.891,.166,.384,.212,.068)
    for(const k of sides){
      box(black,x+k*.207,.887,.166,.068,.223,.129)
      rod(steel,[x+k*.067,.979,.203],[x+k*.067,1.062,.203],.009)
    }
    cushion(0x151b24,x,1.085,.215,.266,.141,.102,.039)
    cushion(0x1f2530,x,.943,1.119,.293,.122,.128,.043)
  }
  box(black,0,.889,1.27,1.4,.057,.541)
  const wheelPoint=a=>[-.37+Math.cos(a)*.168,.959+.16*Math.sin(a),-.374-.051*Math.sin(a)]
  line(black,Array.from({length:21},(_,i)=>wheelPoint(i*tau/20)),.015,6)
  box(black,-.37,.963,-.371,.319,.044,.036)
  rod(black,[0,1.296,-.285],[0,1.192,-.368],.014)
  box(gap,0,1.183,-.369,.25,.061,.033)

  // Aprons follow the chamfered corners of the shell. The centre face
  // steps out in front of the grille, with recessed, ribbed brake ducts.
  for(const e of sides){
    const z=L*e,top=belt(z)
    for(const s of sides){
      const profile=u=>[deck(u*s,z),[u*s*.822,top-.043,z],[u*s*.832,.485,z],
        [u*s*.854,.463,z+e*.063],[u*s*.864,.415,z+e*.071],
        [u*s*.864,.367,z+e*.066],[u*s*.856,.33,z+e*.054],[u*s*.853,.18,z+e*.064],
        [u*s*.884,.146,z+e*.075],[u*s*.88,.114,z+e*.059]]
      const tones=[paint,paint,highlight,black,graphite,paint,paint,shade,gap]
      strip(profile(0),profile(.61),tones)
      strip(profile(.61),profile(1),tones)
      const outer=profile(1)
      const turn=outer.map(([x,y])=>[.892*s,y,e*(L-.153)])
      const end=outer.map(([x,y])=>[.891*s,y,e*(axle+.41)])
      strip(outer.slice(2),turn.slice(2),tones.slice(2));strip(turn.slice(2),end.slice(2),tones.slice(2))
      const lip=[outer[2],turn[2],end[2]]
      strip(lip,lip.map(([x,y,z])=>[.78*s,y,z]),[shade,shade])
      line(alloy,[[0,.462,z+e*.067],[.852*s,.462,z+e*.067],
        [.895*s,.462,e*(L-.153)],[.892*s,.462,e*(axle+.41)]],.004)
    }
  }
  // Flat grille slats sit behind a polished bezel with a vertical spine.
  const grille=(w,b,t,z)=>[[-w,b,z],[w,b,z],[w-.018,t,z+.026],[-w+.018,t,z+.026]]
  const outside=grille(.326,.456,.778,-L-.064)
  const inside=grille(.301,.48,.754,-L-.065)
  solid(steel,grille(.319,.451,.77,-L-.046),grille(.328,.448,.768,-L+.02))
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    quad(chrome,outside[i],outside[j],inside[j],inside[i])
  }
  quad(gap,...inside)
  line(chrome,[...outside,outside[0]],.005)
  for(let i=0;i<13;i++){
    const t=i/13
    box(i%3===2?alloy:graphite,0,.49+t*.275,-L-.071+t*.026,.581-t*.036,i%3===2?.008:.005,.006)
  }
  line(chrome,[[0,.463,-L-.078],[0,.758,-L-.051]],.009)
  rod(steel,[0,.767,-L-.014],[0,.795,-L-.014],.028,14,.009)
  star(draw,(x,y,h)=>[x,.853+y,-L-.014-h],.065)
  // Rectangular lamp pairs with amber corner lenses and fine flute lines.
  for(const s of sides){
    box(black,.574*s,.605,-L-.009,.517,.22,.031)
    box(steel,.534*s,.605,-L-.026,.419,.199,.013)
    use(lamps)
    for(const [x,w,col] of [[.414,.161,0xffd28b],[.619,.224,0xffecb6]]){
      box(col,s*x,.607,-L-.037,w,.17,.012)
      box(0xfff9e3,s*x,.606,-L-.044,w*.86,.125,.005)
      for(let j=1;j<8;j++)box(col,s*(x+w*(j/8-.5)),.605,-L-.048,.005,.152,.004)
    }
    box(0xff8821,.789*s,.607,-L-.036,.085,.18,.028)
    box(0xffb044,.79*s,.617,-L-.053,.078,.086,.01)
    solid(0xff8e28,...[.519,.697].map(y=>[[.832*s,y,-L-.041],[.875*s,y,-L+.132],
      [.806*s,y,-L+.132],[.806*s,y,-L-.041]]))
    for(let j=-2;j<=2;j++){
      const y=.609+.034*j
      quad(0xf57120,[.832*s,y-.004,-L-.045],[.877*s,y-.004,-L+.132],
        [.877*s,y+.004,-L+.132],[.832*s,y+.004,-L-.045])
    }
    use(metal)
    box(steel,.535*s,.505,-L-.041,.411,.014,.026)
    box(black,.556*s,.296,-L-.067,.46,.096,.023)
    box(graphite,.616*s,.222,-L-.069,.312,.042,.019)
    for(let j=0;j<6;j++)box(black,s*(.496+.047*j),.223,-L-.081,.026,.025,.008)
    use(lamps)
    box(0xffba5c,.667*s,.297,-L-.082,.196,.059,.014)
    box(0xffe097,.667*s,.305,-L-.091,.178,.023,.007)
    use(metal)
    for(let k=-1;k<=1;k++)box(steel,.435*s,.298+k*.022,-L-.08,.163,.005,.009)
  }
  box(black,0,.37,-L-.071,.559,.143,.026)
  numberPlate(body,'S   EV 201',-L-.086,.37)
  box(gap,0,.221,-L-.074,.807,.104,.017)
  for(let j=-1;j<=1;j++)box(graphite,0,.221+j*.023,-L-.085,.804,.007,.004)
  box(gap,0,.114,-L-.051,1.775,.024,.08)

  // Layered wraparound taillights. The reverse and stop lenses have
  // separate material gains so their brightness follows the pedals.
  for(const s of sides){
    const x=.569*s
    box(black,x,.61,L+.014,.527,.242,.043)
    box(0x560a12,x,.615,L+.041,.495,.215,.016)
    use(brakeLights)
    box(0xf72414,x,.56,L+.051,.487,.103,.011)
    box(0xe41e17,x,.671,L+.051,.481,.082,.011)
    use(backLights)
    box(0xfff7db,.397*s,.666,L+.06,.128,.072,.011)
    use(lamps)
    box(0xff8620,.726*s,.667,L+.061,.17,.078,.014)
    for(let i=0;i<3;i++){
      box(0xffaf44,.728*s,.642+i*.024,L+.07,.15,.008,.007)
      box(0xce2219,x,.526+i*.033,L+.061,.478,.009,.007)
    }
    use(metal)
    for(const y of [.507,.54,.574,.615,.69,.71])box(0x5a0d14,x,y,L+.069,.494,.006,.006)
    for(const y of [.555,.654]){
      const a=[.817*s,y-.05,L+.057],b=[.862*s,y-.044,L-.122]
      use(y<.6?brakeLights:lamps)
      solid(y<.6?0xe72616:0xff962d,[a,b,[.802*s,y-.045,L-.123],[.796*s,y-.05,L+.057]],
        [a,b,[.802*s,y-.045,L-.123],[.796*s,y-.05,L+.057]].map(([x,h,z])=>[x,h+.092,z]))
      use(metal)
    }
    line(graphite,[[.75*s,belt(L)+.006,L-.034],[.756*s,.771,L+.004],[.792*s,.733,L+.007]],.004)
    box(black,.224*s,.706,L+.04,.077,.021,.042)
    use(lamps)
    box(0xffefc9,.224*s,.695,L+.049,.064,.008,.026)
    box(0xec3217,.703*s,.331,L+.069,.166,.029,.012)
    use(metal)
    const pipeX=-.54+s*.052
    rod(steel,[pipeX,.173,L-.198],[pipeX,.173,L+.083],.047,20)
    rod(chrome,[pipeX,.173,L+.079],[pipeX,.173,L+.087],.048,20)
    rod(gap,[pipeX,.173,L+.087],[pipeX,.173,L+.089],.041,20)
  }
  box(gap,0,.608,L+.019,.594,.187,.05)
  numberPlate(body,'S   EV 201',L+.048,.604)
  box(graphite,0,.718,L+.018,.589,.027,.045)
  rod(gap,[0,.811,L+.003],[0,.811,L+.013],.074,32)
  star(draw,(x,y,h)=>[x,.811+y,L+.024+h],.069)
  // Raised metal 190 E / 2.5-16 lettering on the boot lid.
  const glyphs={
    1:['032027','0747'],9:['4740000343'],0:['0007474000'],E:['40000747','0434'],
    2:['004044040747'],5:['400003434707'],6:['400007474303'],'.':['2627'],'-':['0333']
  }
  function badge(label,start){
    for(const [i,char] of [...label].entries())for(const stroke of glyphs[char]||[]){
      const p=[]
      for(let j=0;j<stroke.length;j+=2)p.push([start+i*.041+.006*Number(stroke[j]),.83-.006*Number(stroke[j+1]),L+.014])
      line(graphite,p.map(([x,y,z])=>[x+.001,y-.003,z-.004]),.0045)
      line(chrome,p,.0033)
    }
  }
  badge('190 E',-.674);badge('2.5-16',.446)
  box(gap,0,.216,L+.063,.783,.111,.016)
  for(let i=-2;i<=2;i++)box(graphite,.156*i,.197,L+.065,.018,.117,.033)
  // Rear visor, low boot spoiler, swept uprights and two-piece
  // adjustable aerofoil leave an open view under the upper blade.
  const blade=(color,w,profile)=>solid(color,...sides.map(s=>profile.map(([z,y])=>[w*s,y,z])))
  blade(paint,.685,[[.858,1.327],[.883,1.363],[1.049,1.354],[1.048,1.32],[.913,1.306]])
  blade(graphite,.666,[[1.012,1.322],[1.047,1.322],[1.048,1.309],[1.02,1.307]])
  blade(paint,.805,[[1.963,.91],[2.104,.952],[2.202,.972],[2.21,.927],[2.159,.881],[1.963,.88]])
  blade(shade,.807,[[2.154,.886],[2.208,.93],[2.215,.915],[2.165,.879]])
  for(const s of sides){
    const support=(color,x,w,profile)=>solid(color,...[x-w/2,x+w/2].map(dx=>profile.map(([z,y])=>[dx*s,y,z])))
    support(paint,.741,.089,[[1.723,.885],[1.854,.93],[2.024,1.216],[2.117,1.255],[2.207,1.25],[2.146,.918],[2.086,.878]])
    support(shade,.742,.094,[[1.718,.883],[1.805,.891],[2.155,.899],[2.144,.885]])
    support(paint,.785,.026,[[1.934,1.208],[2.037,1.263],[2.235,1.29],[2.224,1.21],[2.004,1.173]])
    for(const z of [2.046,2.174])rod(steel,[.795*s,1.232,z],[.804*s,1.232,z],.009,8)
  }
  blade(paint,.776,[[1.954,1.213],[2.024,1.253],[2.144,1.26],[2.159,1.227],[2.044,1.202]])
  blade(graphite,.754,[[2.136,1.254],[2.204,1.277],[2.211,1.26],[2.142,1.236]])
  blade(highlight,.755,[[2.201,1.276],[2.22,1.284],[2.223,1.277],[2.21,1.269]])

  use(rim)
  evolutionRim(draw)
}

// Six dished satin spokes, vented rotors and a recessed, bolted hub.
// One set of vertex buffers is reused on all four spindles.
function evolutionRim(draw){
  const {quad,rod}=draw
  const polar=(angle,r,x)=>[x,r*Math.cos(angle),r*Math.sin(angle)]
  const circle=(r,a,b,color)=>rod(color,[a,0,0],[b,0,0],r,40)
  const ring=(profile,n=40)=>{
    const row=i=>profile.map(([x,r])=>polar(tau*i/n,r,x))
    let a=row(0)
    for(let j=1;j<=n;j++){
      const b=row(j)
      for(let k=1;k<a.length;k++)quad(profile[k][2],a[k-1],a[k],b[k],b[k-1])
      a=b
    }
  }
  const dark=0x20252a
  ring([[-.119,.19],[-.118,.305,rubber],[-.097,.331,dark],[-.075,.337,rubber],
    [-.067,.334,gap],[-.062,.337,rubber],[-.021,.337,dark],[-.016,.333,gap],
    [-.012,.337,rubber],[.034,.337,dark],[.039,.333,gap],[.044,.337,rubber],
    [.092,.337,dark],[.116,.319,rubber],[.124,.29,dark],[.122,.246,rubber],
    [.118,.228,dark],[.109,.219,gap],[.047,.192,graphite]])
  ring([[.122,.286],[.126,.283,graphite],[.124,.28,dark],[.124,.277,black]])
  ring([[.12,.253],[.126,.237,steel],[.13,.233,chrome],[.131,.223,alloy],
    [.123,.216,steel],[.122,.207,alloy],[.111,.202,chrome],[.079,.202,graphite]])
  circle(.211,-.072,.044,gap)
  circle(.162,.044,.059,steel)
  circle(.103,.059,.061,graphite)
  for(let i=0;i<30;i++){
    const a=tau*i/30
    rod(gap,polar(a,.143,.059),polar(a,.143,.063),.005,5)
  }
  for(let i=0;i<6;i++){
    const a=tau*i/6
    const cross=(r,half,x)=>[
      polar(a-half-.02,r,.069),polar(a-half-.02,r,x-.012),polar(a-half,r,x),
      polar(a+half,r,x),polar(a+half+.02,r,x-.012),polar(a+half+.02,r,.069)]
    const path=[cross(.079,.436,.102),cross(.132,.217,.123),cross(.188,.179,.129),cross(.215,.254,.118)]
    const tones=[graphite,alloy,chrome,steel,graphite]
    for(let j=1;j<path.length;j++)for(let k=0;k<5;k++)
      quad(tones[k],path[j-1][k],path[j][k],path[j][k+1],path[j-1][k+1])
  }
  circle(.094,.061,.099,steel)
  circle(.084,.099,.104,alloy)
  circle(.044,.104,.11,chrome)
  circle(.039,.11,.112,graphite)
  star(draw,(x,y,h)=>[.116+h,y,x],.035)
  for(let i=0;i<5;i++){
    const a=i*tau/5
    rod(gap,polar(a,.066,.104),polar(a,.066,.107),.013,10)
    rod(steel,polar(a,.066,.107),polar(a,.066,.116),.009,6)
  }
}
