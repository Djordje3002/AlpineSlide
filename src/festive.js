import * as T from 'three';

// Pack the carved pieces into one vertex-coloured mesh per moving part.
function kit() {
  const vertices=[], colours=[], v=new T.Vector3(), q=new T.Quaternion();
  function add(shape, color, x,y,z, sx,sy,sz, rx=0,ry=0,rz=0) {
    const a=shape.attributes.position, idx=shape.index, c=new T.Color(color);
    if(rx.isQuaternion) q.copy(rx);
    else q.setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
    for(let i=0;i<(idx?.count ?? a.count);i++){
      v.fromBufferAttribute(a,idx?idx.getX(i):i);
      v.set(v.x*sx,v.y*sy,v.z*sz).applyQuaternion(q);
      vertices.push(x+v.x,y+v.y,z+v.z);
      colours.push(c.r,c.g,c.b);
    }
  }
  const box=new T.BoxGeometry(), ball=new T.IcosahedronGeometry(1,0), round=new T.IcosahedronGeometry(1,1);
  const tube=new T.CylinderGeometry(.8,1,1,6);
  return {
    add, box:(...a)=>add(box,...a), oval:(...a)=>add(ball,...a), round:(...a)=>add(round,...a),
    branch(c,r,a,b){
      const d=new T.Vector3(...b).sub(new T.Vector3(...a));
      add(tube,c,a[0]+d.x/2,a[1]+d.y/2,a[2]+d.z/2,r,d.length(),r,
        new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));
    },
    build(){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
      geo.computeVertexNormals();
      return geo;
    }
  };
}

function reindeerParts(){
  const body=kit(), head=kit(), leg=kit();
  const tan=0xbe7040, dark=0x402422, white=0xffebc7;
  body.round(tan,0,.81,0,.60,.305,.25);
  body.round(white,.02,.69,0,.48,.21,.217);
  body.round(tan,.38,1,0,.245,.385,.205,0,0,-.34);
  body.oval(white,.533,.95,0,.104,.33,.175,0,0,-.23);
  body.oval(white,-.57,.95,0,.179,.092,.082,0,0,-.58);
  body.round(0xd61c2e,.435,1.15,0,.247,.084,.229,0,0,-.32);
  body.round(0xffb329,.664,1.02,0,.074,.078,.074);
  body.round(0xffb329,.45,1.14,.222,.04,.042,.04);
  for(const s of [-1,1]){
    body.oval(0xfad6a1,-.35,.925,s*.168,.042,.037,.031);
    body.oval(0xfad6a1,-.23,.96,s*.182,.031,.029,.031);
    body.oval(0xfad6a1,-.29,.86,s*.219,.027,.024,.024);
    head.oval(tan,-.083,.245,.199*s,.08,.156,.075,.99*s,0,.35);
    head.oval(white,-.047,.26,.207*s,.066,.123,.045,.99*s,0,.35);
    head.round(0x1e1522,.157,.162,.169*s,.055,.067,.041);
    head.oval(0xffffff,.17,.189,.202*s,.017,.017,.015);
    const a=[-.042,.20,s*.10], b=[-.099,.47,s*.183], c=[-.244,.60,s*.286];
    for(const [u,v] of [[a,b],[b,c],[c,[-.28,.79,s*.315]],[b,[.02,.657,s*.22]],[c,[-.405,.717,s*.307]]])
      head.branch(0x673d2b,.034,u,v);
  }
  head.round(tan,.07,.133,0,.26,.235,.209);
  head.round(white,.298,.063,0,.182,.128,.16);
  head.round(0xff2831,.441,.105,0,.09,.085,.097);
  head.oval(0xffaf9c,.485,.146,.04,.024,.019,.021);
  leg.oval(tan,0,-.108,0,.115,.214,.10);
  leg.branch(0x75432c,.06,[0,-.17,0],[0,-.566,0]);
  leg.box(dark,.014,-.596,0,.14,.105,.114);
  return [body.build(),head.build(),leg.build()];
}

// Two shallow pyramids meet along the folded star rim. The raised jewel and
// polished edges remain visible even when the free camera sees it side-on.
function treeStar() {
  const pos=[], rgb=[];
  function facet(a,b,c,tint){
    pos.push(...a,...b,...c);
    const color=new T.Color(tint);
    for(let j=0;j<3;j++)color.toArray(rgb,rgb.length);
  }
  const ring=(j,side,r=(j%2?.347:.84),depth=.046)=>{
    const t=j*Math.PI/5;
    return [Math.sin(t)*r,Math.cos(t)*r,side*depth];
  };
  for(let j=0;j<10;j++){
    for(const side of [-1,1]){
      const a=ring(j,side),b=ring(j+1,side);
      facet(a,b,[0,0,.327*side],j%2?0xffa527:0xffe68a);
      const p=ring(j,side,.179,.338),q=ring(j+1,side,.179,.338);
      facet(p,q,[0,0,.464*side],j%2?0xfffcd6:0xffdf62);
      facet(p,q,[0,0,.164*side],0xc68421);
    }
    const a=ring(j,1),b=ring(j+1,1),c=ring(j,-1),d=ring(j+1,-1);
    facet(a,c,b,0xe99518);
    facet(b,c,d,0xffc54d);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  return new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
}

// Both animals stand on the raised snow plinth. A single soft decal anchors
// the hooves without adding shadow maps to the mobile renderer.
function hoofShadows(scene) {
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      void main(){
        vec2 q=vec2(abs(p.x)-1.42,p.y);
        q=mat2(.891,-.454,.454,.891)*q;
        vec2 foot=abs(q)-vec2(.33,.132);
        float body=exp(-4.5*q.x*q.x-11.*q.y*q.y);
        float hoof=exp(-54.*dot(foot,foot));
        float edge=1.-smoothstep(3.25,3.42,length(vec2(p.x,2.86-p.y)));
        gl_FragColor=vec4(.051,.08,.154,edge*(.39*body+.45*hoof));
      }`
  });
  const shadow=new T.Mesh(new T.PlaneGeometry(4.84,1.6),material);
  shadow.position.set(0,.186,2.86);
  shadow.rotation.x=-Math.PI/2;
  scene.add(shadow);
}

export function createFestive(scene){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let seed=9321;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const tree=kit(), lights=kit(), p=[], c=[], sizes=[];
  const TAU=Math.PI*2, snow=0xf1f8ff, gold=0xffba36;
  const mat=new T.MeshLambertMaterial({vertexColors:true}), bulb=new T.MeshBasicMaterial({vertexColors:true});
  function glow(x,y,z,color,size){
    p.push(x,y,z); c.push(...new T.Color(color).toArray()); sizes.push(size);
  }
  tree.add(new T.CylinderGeometry(.41,.61,2.8,12),0x62412a,0,1.4,0,1,1,1);
  tree.add(new T.CylinderGeometry(3.43,3.49,.18,40),snow,0,.09,0,1,1,1);
  for(let n=0;n<8;n++){
    const rad=3.24-.357*n, y=1.50+n*1.015, h=2.85-n*.2;
    const evergreen=n%2?0x0b5c46:0x114c40;
    tree.add(new T.ConeGeometry(rad*.938,h,22),evergreen,0,y+h/2,0,1,1,1);
    const count=23-2*n;
    for(let j=0;j<count;j++){
      const a=TAU*j/count+n*.44, r=rad*(.62+.04*rand()), yy=y+.215+rand()*.12;
      const x=Math.sin(a)*r, z=Math.cos(a)*r;
      const w=rad*3.38/count;
      tree.oval(j%2?evergreen:0x14654c,x,yy,z,w,.342,.47*rad,.296,a,0);
      tree.oval(snow,x,yy+.178,z,w*.96,.267,.445*rad,.319,a,0);
    }
    tree.add(new T.ConeGeometry(rad*.795,h*.89,19),snow,0,y+h*.568,0,1,1,1);
    const countLights=20+Math.round(rad*16);
    let prev;
    for(let j=0;j<=countLights;j++){
      const a=TAU*j/countLights, curve=.135*Math.cos(a*6+n);
      const r=rad*1.022+.036;
      const x=Math.sin(a)*r, z=Math.cos(a)*r, yy=y+curve-.035;
      if(prev) tree.branch(gold,.016,prev,[x,yy,z]);
      prev=[x,yy,z];
      if(!j) continue;
      const col=[0xffbd40,0xffe793,0xff6c38,0xffda69,0xfff2bb,0xffca45,0xff514a,0xffca45][j%8];
      lights.oval(col,x,yy,z,.061,.072,.061);
      glow(x,yy,z,col,.98);
      if(j%4===1){
        const tint=[0xc61829,0xfeb121,0x147785,0xdb3043][(n+(j-1)/4)%4];
        tree.oval(tint,x,yy-.198,z,.136,.156,.136);
        tree.box(gold,x,yy-.064,z,.084,.097,.084);
        lights.oval(0xfff5c9,x+.098*Math.sin(a-.38),yy-.135,z+.098*Math.cos(a-.38),.032,.037,.032);
      }
    }
  }
  const topper=treeStar();
  topper.position.y=10.55;
  scene.add(topper);
  glow(0,10.55,0,0xffab27,4.7);
  hoofShadows(scene);
  for(let j=0;j<21;j++){
    const a=j*TAU/21, r=(Math.abs(Math.cos(a)-.87)<.18?1.89:2.38)+rand()*.32;
    const x=r*Math.sin(a), z=r*Math.cos(a);
    const w=.435+rand()*.305,h=.29+rand()*.53;
    const color=[0xef3939,0x0f9e82,0xa92242,0x287a99,0xf2ac27][j%5], ribbon=j%2?gold:snow;
    tree.box(color,x,.18+h/2,z,w,h,w);
    tree.box(color,x,.19+h,z,w+.06,.115,w+.06);
    tree.box(ribbon,x,.217+h/2,z,w+.07,h+.084,.102);
    tree.box(ribbon,x,.217+h/2,z,.102,h+.082,w+.07);
    for(const s of [-1,1]) tree.oval(ribbon,x+s*.088,.32+h,z,.121,.075,.067,0,0,.46*s);
  }
  scene.add(new T.Mesh(tree.build(),mat),new T.Mesh(lights.build(),bulb));
  const spots=new T.BufferGeometry();
  spots.setAttribute('position',new T.Float32BufferAttribute(p,3));
  spots.setAttribute('color',new T.Float32BufferAttribute(c,3));
  spots.setAttribute('size',new T.Float32BufferAttribute(sizes,1));
  const uniforms={now:{value:0},height:{value:800}};
  const halos=new T.Points(spots,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexColors:true,
    vertexShader:`
      uniform float now, height;
      attribute float size;
      varying vec3 tint;
      varying float star;
      void main(){
        star=step(3.8,size);
        vec4 mv=modelViewMatrix*vec4(position,1.);
        mv.z+=.13+star*.41;
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(size*height*.5*projectionMatrix[1][1]/max(.2,-mv.z),1.,230.);
        tint=color*(.84+.16*sin(3.*now+position.x*9.+position.y*7.));
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying float star;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=length(p);
        float rays=star*exp(-39.*min(abs(p.x),abs(p.y))-2.7*r);
        gl_FragColor=vec4(tint,.78*exp(-r*5.)+.19*max(0.,1.-r)+.56*rays);
      }`
  }));
  halos.onBeforeRender=renderer=>{uniforms.height.value=renderer.domElement.height;};
  scene.add(halos);
  const parts=reindeerParts().map((geometry,k)=>{
    const mesh=new T.InstancedMesh(geometry,mat,k===2?20:5);
    mesh.frustumCulled=false; scene.add(mesh); return mesh;
  });
  const base=new T.Object3D(), joint=new T.Object3D(), final=new T.Matrix4();
  function animate(t){
    if(reduced.matches)t=0;
    uniforms.now.value=t; topper.rotation.y=.29*t;
    for(let i=0;i<5;i++){
      const fly=i>1, phase=6.9*t+i*.8;
      if(fly){
        const a=t*.17-i*.102, r=33+Math.sin(i)*1.2;
        base.position.set(r*Math.sin(a),15+1.82*Math.sin(a*3)+.26*Math.cos(phase),r*Math.cos(a));
        base.rotation.set(0,a,.117*Math.sin(phase)+.145*Math.cos(a*3),'YXZ');
        base.scale.setScalar(1.55);
      }else{
        const sign=i?1:-1;
        base.position.set(sign*1.42,.19,2.86);
        base.rotation.set(0,i?Math.PI+.48:-.46,0);
        base.scale.setScalar(i?.92:1.114);
      }
      base.updateMatrix(); parts[0].setMatrixAt(i,base.matrix);
      joint.position.set(.476,1.205,0);
      joint.rotation.set(0,fly?0:Math.sin(t*.81+i*4)*.30,fly?.11*Math.cos(phase):.09*Math.sin(t*2.11+i)-.58*Math.pow(.5+.5*Math.sin(t*.85+i*3),7));
      joint.updateMatrix(); parts[1].setMatrixAt(i,final.multiplyMatrices(base.matrix,joint.matrix));
      for(let j=0;j<4;j++){
        const side=j%2?1:-1, end=j<2?1:-1;
        joint.position.set(.33*end,.649,.132*side);
        joint.rotation.set(0,0,fly?end*(.25+.84*Math.sin(phase+side*.65)):end*.07+side*.06);
        joint.updateMatrix(); parts[2].setMatrixAt(i*4+j,final.multiplyMatrices(base.matrix,joint.matrix));
      }
    }
    for(const m of parts) m.instanceMatrix.needsUpdate=true;
  }
  animate(0);
  return animate;
}
