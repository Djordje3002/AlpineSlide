import {villageAir} from './air.js'
import {buildStreet} from './streetscape.js'
import * as THREE from 'three';

// The shopfronts are painted once, so even the smallest balconies and
// illuminated window frames fit in a handful of draw calls.
function painting(w, h, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const shops = [
  ['KONDITOREI', '#cca38a', '#842c30', '#523337'],
  ['HOTEL  ALPINA', '#dde0d0', '#264c49', '#453234'],
  ['CHALET  NOËL', '#a95f43', '#5f2830', '#362431'],
  ['SKI  CLUB', '#809da7', '#23344a', '#412c32'],
  ['CAFÉ  STELLA', '#dfba84', '#2f5248', '#583439'],
  ['EDELWEISS', '#e4d6b8', '#873c41', '#483338'],
];

function facade(i) {
  return painting(800, 640, c => {
    const [name, wall, trim, wood] = shops[i];
    function rect(x, y, w, h, color) {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }
    function lit(x, y, r, alpha) {
      const halo = c.createRadialGradient(x, y, 0, x, y, r);
      halo.addColorStop(0, 'rgba(255,175,69,' + alpha + ')');
      halo.addColorStop(1, 'rgba(255,140,50,0)');
      rect(x-r, y-r, 2*r, 2*r, halo);
    }
    rect(0, 0, 800, 640, wall);
    rect(0, 0, 800, 285, i%2 ? wood : '#00000014');
    for (let j = 0; j < 640; j+=15) {
      rect(0, j, 800, 2, '#2d14232a');
      rect(0, j+2, 800, 1, '#fcdbb423');
    }
    // Fine timber grain and a stone plinth remain cheap at street level.
    let fleck = 103 + i;
    const grain = () => ((fleck = Math.imul(fleck,1664525)+1013904223|0) >>> 0)/4294967296;
    for (let k=0; k<2000; k++) {
      const x=grain()*800, y=grain()*640;
      rect(x,y,2+grain()*31,1+grain()*1.2,k%2?'#21162914':'#ffedb51c');
    }
    rect(0, 587, 800, 53, '#564854');
    for (let row=0; row<3; row++) for (let k=-1; k<11; k++) {
      rect(k*77+39*(row%2),589+row*18,73,15,grain()>.5?'#786768':'#695d64');
    }
    for (const x of [0, 770]) rect(x, 0, 30, 640, wood);
    for (const y of [0, 275]) rect(0, y, 800, 28, wood);
    function window(x, y, w, h, litRoom, door=false) {
      if(litRoom) lit(x+w/2, y+h/2, w*1.45, .76);
      rect(x-12, y-12, w+24, h+24, wood);
      rect(x-6, y-6, w+12, h+12, '#b98258');
      const glass = c.createLinearGradient(0, y, 0, y+h);
      glass.addColorStop(0, litRoom ? '#f99141' : '#2d3144');
      glass.addColorStop(.48, litRoom ? '#fff6a6' : '#4b5771');
      glass.addColorStop(1, litRoom ? '#ffbf5b' : '#242435');
      rect(x, y, w, h, glass);
      if(litRoom) {
        for(const side of [0, 1]) {
          c.fillStyle = '#d75125a8';
          c.beginPath();
          c.moveTo(x+w*side, y);
          c.lineTo(x+w*(side ? .68 : .32), y);
          c.lineTo(x+w*(side ? .93 : .07), y+h*.72);
          c.lineTo(x+w*(side ? .83 : .17), y+h);
          c.lineTo(x+w*side, y+h);
          c.fill();
        }
      }
      // Each glowing shop window has a miniature display with evergreen
      // cutouts, stacked parcels and the reflection of a street light.
      if(w>135) {
        const bx=x+(x<300?.32:.67)*w;
        for(let j=0;j<4;j++){
          const r=37-6*j, b=y+h-10-j*23;
          c.fillStyle=['#61372b','#633a2a','#7b492e','#98522a'][j];
          c.beginPath();c.moveTo(bx-r,b);c.lineTo(bx,b-47);
          c.lineTo(bx+r,b);c.fill();
          for(let k=0;k<4;k++)rect(bx+r*(k-1.55)*.43,b-8+(k%2)*3,4,4,'#ffce50');
        }
        lit(bx,y+h-124,28,.91);
        rect(bx-4,y+h-127,8,8,'#fffee7');
        for(let j=0;j<5;j++){
          const u=x+12+j*34, size=15+(i*9+j*7)%22;
          rect(u,y+h-size,31,size,j%2?'#aa4832':'#733729');
          rect(u+11,y+h-size,6,size,'#e59948');
          rect(u,y+h-size,31,4,'#f0a745');
        }
        const reflection=c.createLinearGradient(x,y,x+w,y+h/2);
        for(const [t,a] of [[0,0],[.33,.03],[.34,.27],[.48,.03],[.55,.18],[.75,0]])
          reflection.addColorStop(t,'rgba(255,254,234,'+a+')');
        rect(x,y,w,h,reflection);
      }
      const frost = c.createLinearGradient(0,y,0,y+h);
      frost.addColorStop(0,'#ccd9ff38');
      frost.addColorStop(.13,'#e0efff00');
      frost.addColorStop(.84,'#e0efff00');
      frost.addColorStop(1,'#d6edff8a');
      rect(x,y,w,h,frost);
      const panes = w > 135 ? 3 : 2;
      for(let k=1;k<panes;k++) rect(x+w*k/panes-3, y, 6, h, wood);
      rect(x, y+h*.33, w, 6, wood);
      if (!door) {
        rect(x-21, y+h+8, w+42, 12, wood);
        rect(x-22, y+h+4, w+44, 9, '#e0edff');
      }
    }
    for (let j=0; j<3; j++) {
      const x = 105+j*245;
      for (const s of [-1, 1]) {
        const sx = x+50+s*83-19;
        rect(sx, 52, 38, 144, trim);
        for(let k=0;k<11;k++) rect(sx+2, 57+k*12, 34, 3, '#210f2455');
      }
      window(x, 55, 100, 140, j!==(i*2)%5);
    }
    for (const x of [84, 524]) window(x, 366, 192, 174, true);
    rect(330, 362, 140, 278, wood);
    rect(339, 370, 122, 270, trim);
    window(360, 394, 80, 120, true, true);
    rect(440, 545, 9, 9, '#ffcf6a');
    rect(160, 259, 480, 80, wood);
    rect(166, 265, 468, 68, '#dfad63');
    rect(169, 268, 462, 62, trim);
    for (const x of [177,616]) for (const y of [275,318]) rect(x,y,6,6,'#ffcb78');
    c.font = 'bold 40px Georgia,serif';
    c.textAlign = 'center';
    c.fillStyle = '#fff5bf';
    c.fillText(name, 400, 314, 420);
    lit(400, 325, 180, .26);
    const shade = c.createLinearGradient(0,0,0,640);
    shade.addColorStop(0, '#13193188');
    shade.addColorStop(.14, '#13193100');
    shade.addColorStop(.43, '#13193111');
    shade.addColorStop(.44, '#13193177');
    shade.addColorStop(.58, '#13193100');
    shade.addColorStop(1, '#13193144');
    rect(0, 0, 800, 640, shade);
  });
}

// A single shared evergreen mesh. Offset lobes at each level break up the
// silhouette. The dark folded undersides remain visible below the caps.
function spruce(rings=16,levels=6) {
  const pos=[],rgb=[];
  function face(a,b,c,tint){
    pos.push(...a,...b,...c);
    const col=new THREE.Color(tint);
    for(let j=0;j<3;j++)rgb.push(col.r,col.g,col.b);
  }
  for(let tier=0;tier<levels;tier++){
    const k=5*tier/(levels-1);
    const r=.216-k*.025, base=.105+k*.128;
    const point=(i,f,y)=>{
      const a=i*Math.PI*2/rings+k*2.27, wave=Math.cos(a*5+k);
      const reach=r*f*((i%2?.69:1)+.087*wave);
      return [Math.sin(a)*reach,base+y+r*f*((i%2?.14:-.035)+.055*wave),Math.cos(a)*reach];
    };
    for(let i=0;i<rings;i++){
      const p=point(i,1,0),q=point(i+1,1,0);
      const a=point(i,.988,.051),b=point(i+1,.988,.051);
      const m=point(i,.62,.124),n=point(i+1,.62,.124);
      const green=i%2?0x143735:0x1e504b,cap=i%2?0xc3d7ed:0xeff5ff;
      face(q,p,[0,base-.013,0],0x132d39);
      face(p,q,b,green);face(p,b,a,green);
      face(a,b,n,cap);face(a,n,m,cap);
      face(m,n,[0,base+.278,0],k===5?0xffffff:0xa1b9d2);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();
  return g;
}

function clockFace() {
  return painting(384,384,c=>{
    c.translate(192,192);
    for(const [r,col] of [[192,'#20303b'], [178,'#ffc160'],[170,'#392933'],[160,'#fff1ab']]) {
      c.beginPath();
      c.arc(0,0,r,0,2*Math.PI);
      c.fillStyle = col;
      c.fill();
    }
    c.fillStyle='#412534';
    for (let i=0;i<60;i++){
      if(i%5===0) c.fillRect(-5,-152,10,35);
      else c.fillRect(-2,-152,4,10);
      c.rotate(Math.PI/30);
    }
    c.rotate(-.48);
    c.fillRect(-7,-88,14,100);
    c.rotate(.39);
    c.fillRect(-5,-126,10,150);
  });
}

export function createVillage(scene,track) {
  let seed = 716;
  function random() {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    return (seed>>>0)/4294967296;
  }

  const full = 2*Math.PI;
  const lamps = [], hues = [], sizes = [];
  const templates = {
    box: new THREE.BoxGeometry(1,1,1),
    pine: new THREE.ConeGeometry(1,1,8),
    spruce: spruce(),
    grove: spruce(12,4),
    spire: new THREE.ConeGeometry(1,1,4),
    pole: new THREE.CylinderGeometry(1,1,1,8),
    bank: new THREE.IcosahedronGeometry(1,0),
    ball: new THREE.IcosahedronGeometry(1,1),
    disc: new THREE.CircleGeometry(1,48),
    board: new THREE.PlaneGeometry(1,1),
  };
  const shape = new THREE.Shape();
  shape.moveTo(-.5,0);
  shape.lineTo(.5,0);
  shape.lineTo(0,1);
  shape.closePath();
  templates.gable = new THREE.ExtrudeGeometry(shape, {depth:1,bevelEnabled:false}).translate(0,0,-.5);
  const solid = new THREE.MeshLambertMaterial({flatShading:true});
  const bright = new THREE.MeshBasicMaterial();
  const frost = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const contact = new THREE.MeshBasicMaterial({
    map:painting(64,64,c=>{
      const g=c.createRadialGradient(32,32,0,32,32,32);
      g.addColorStop(0,'#0c1a38c4');
      g.addColorStop(.48,'#1724448b');
      g.addColorStop(1,'#27355600');
      c.fillStyle=g;c.fillRect(0,0,64,64);
    }),transparent:true,depthWrite:false
  });
  const fronts = shops.map((_,i) => new THREE.MeshBasicMaterial({map:facade(i)}));
  const glazing=new THREE.MeshBasicMaterial({map:painting(128,160,c=>{
    const g=c.createLinearGradient(0,0,0,160);
    for(const [t,tint] of [[0,'#9c4224'],[.22,'#ffb044'],[.58,'#ffec9a'],[1,'#ef7641']])
      g.addColorStop(t,tint);
    c.fillStyle=g;c.fillRect(0,0,128,160);
    for(const side of [1,-1]){
      c.save();c.translate(side===1?0:128,0);c.scale(side,1);
      c.fillStyle='#83312894';c.beginPath();c.moveTo(0,0);c.lineTo(39,0);
      c.lineTo(9,111);c.lineTo(25,160);c.lineTo(0,160);c.fill();
      c.restore();
    }
    c.fillStyle='#522e29';c.fillRect(0,47,128,7);c.fillRect(59,0,10,160);
  })});
  const dial = new THREE.MeshBasicMaterial({map:clockFace()});
  const spill = new THREE.MeshBasicMaterial({
    map:painting(128,128,c=>{
      const g=c.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'#ffae53bb');
      g.addColorStop(.4,'#ff94274f');
      g.addColorStop(1,'#ff5c0000');
      c.fillStyle=g;
      c.fillRect(0,0,128,128);
    }), transparent:true, depthWrite:false, blending:THREE.AdditiveBlending
  });
  const batches = new Map();
  const world = new THREE.Matrix4(), dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const air = villageAir(scene,world);
  const white = 0xe1efff, iron = 0x20303b;
  function anchor(angle,radius) {
    world.makeRotationY(angle);
    world.setPosition(-Math.sin(angle)*radius,0,-Math.cos(angle)*radius);
  }
  function put(kind, color, x,y,z,w,h,d,rz=0,ry=0,rx=0,material=solid) {
    const key=kind+material.id;
    if(!batches.has(key)) batches.set(key,{geometry:templates[kind],material,items:[]});
    dummy.position.set(x,y,z);
    dummy.rotation.set(rx,ry,rz);
    dummy.scale.set(w,h,d);
    dummy.updateMatrix();
    batches.get(key).items.push([dummy.matrix.clone().premultiply(world),color]);
  }
  function bulb(x,y,z,color,size) {
    pos.set(x,y,z).applyMatrix4(world).toArray(lamps,lamps.length);
    new THREE.Color(color).toArray(hues,hues.length);
    sizes.push(size);
  }
  function pool(x,z,w,d) {
    put('board',0xffffff,x,.035,z,w,d,1,0,0,-Math.PI/2,spill);
  }
  function shadow(x,z,w,d) {
    put('board',0xffffff,x,track?-.056:.014,z,w,d,1,0,0,-Math.PI/2,contact);
  }
  function tree(x,z,h,distant=false) {
    const phase=random(),w=h*(.87+.2*phase);
    shadow(x,z,w*.79,w*.72);
    put('pole',0x413436,x,.1*h,z,.034*h,h*.2,.034*h);
    put(distant||h>10.5?'grove':'spruce',phase>.5?0xffffff:0xc6d8f1,x,0,z,w,h,w,0,phase*full,0,frost);
    put('bank',white,x,.04,z,w*.152,h*.059,w*.16);
    if(!distant&&h<9.5&&phase>.49){
      for(let j=0;j<20;j++){
        const theta=j*1.17+phase, u=j/20;
        const radius=w*(.212-u*.144);
        bulb(x+radius*Math.sin(theta),h*(.2+.66*u),z+radius*Math.cos(theta),
          j%4?0xffc965:phase>.72?0xff573f:0x80ffe8,.79);
      }
    }
  }
  function chalet(i) {
    const id = (i*5+Math.floor(i/6))%shops.length;
    const wood = shops[id][3], trim=shops[id][2];
    const low = !track && i===23;
    const w=8.2+random()*2, h=(6.6+random()*2.4)*(low?.86:1), peak=w*(.27+random()*.18)*(low?.72:1);
    shadow(0,-3.2,w*1.94,14);
    put('box', shops[id][1],0,h/2,-3.5,w,h,7);
    put('board',0xffffff,0,h/2,.012,w,h,1,0,0,0,fronts[id]);
    put('gable',wood,0,h,-3.5,w,peak,7);
    // Half timbering extends over the exposed sidewalls of street facades.
    if(track)for(const side of [-1,1]){
      const x=side*(w*.5+.03)
      for(const z of [-.16,-3.5,-6.84])put('box',wood,x,h/2,z,.16,h,.19)
      for(const y of [.36,h*.514,h-.11])put('box',wood,x,y,-3.5,.16,.2,7)
      for(const z of [-2,-5])for(const sign of [-1,1]){
        put('box',trim,x,h*.75,z+sign*.97,.14,1.74,.32)
        if(sign<0)put('box',white,x,h*.75-.93,z,.24,.14,1.98)
      }
      put('box',wood,side*w*.27,h+peak*.26,.052,w*.49,.175,.16,-side*Math.atan2(peak*.52,w*.49))
    }
    // Broad eaves and a deep, continuous cap of fresh snow.
    const pitch=Math.atan2(peak,w/2), half=w/2+.74;
    for (const side of [-1,1]) {
      const y=h+peak-half*.5*Math.tan(pitch);
      for (const [rise,c,depth] of [[0,wood,.36],[.35,white,.38]]) {
        put('box',c,side*half*.5,y+rise,-3,half/Math.cos(pitch)+.22,depth,8.6,-side*pitch);
      }
      for(let j=0;j<11;j++) {
        const x=half*(j+.5)/11;
        bulb(x*side,h+peak-x*Math.tan(pitch)-.12,1.34, j%3 ? 0xffd075 : i%2 ? 0xff5b46 : 0x72ffcc,.74);
      }
      // Small irregular ice spears along the cold outer edge of the roof.
      for(let j=0;j<6;j++){
        const drop=.19+.34*Math.abs(Math.sin(j*17+i));
        put('spire',0xb4dffa,side*(half-.09),h-half*Math.tan(pitch)+peak-.11-drop*.5,
          1.08-j*.24,.095,drop,.095,Math.PI);
      }
      // Small snow-covered striped awnings over the display windows.
      const x=side*.275*w;
      put('box',trim,x,h*.444,.45,.32*w,.13,1.12,0,0,.31);
      put('box',white,x,h*.444+.13,.45,.33*w,.18,1.15,0,0,.31);
      put('box',trim,x,h*.444-.25,.98,.32*w,.24,.08);
      for (let j=-2;j<=2;j++)put('box',0xffe3bd,x+j*.063*w,h*.444-.25,1.026,.023*w,.24,.03);
      for (let j=0;j<4;j++) bulb(x+(j-1.5)*.073*w,h*.444-.41,1.03,0xffc56c,.9);
      pool(x, .75, 5, 6);
      // Projecting sills, shutter rails and a pair of bracket lanterns.
      put('box',wood,x,h*.126,.12,w*.29,.19,.28);
      put('box',white,x,h*.126+.12,.15,w*.30,.1,.35);
      const lx=side*w*.108,ly=h*.334;
      put('box',iron,lx,ly+.31,.27,.085,.083,.61);
      put('box',0xffdc88,lx,ly,.51,.26,.45,.26,0,0,0,bright);
      put('spire',iron,lx,ly+.28,.51,.32,.17,.32,0,Math.PI/4);
      put('box',iron,lx,ly-.24,.51,.33,.07,.33);
      bulb(lx,ly,.68,0xffac45,2.46);
      for (let k=0;k<2;k++) for(let p=0;p<2;p++) {
        const wy=h*(.25+k*.5),wz=-2-p*3;
        put('box',wood,side*w*.5,wy,wz,.1,1.72,1.46);
        const lit=k===0||(id+p+i)%4!==0;
        put('board',lit?0xffffff:0x425995,side*(w*.5+.07),wy,wz,1.19,1.48,1,0,side*Math.PI/2,0,glazing);
        put('box',white,side*(w*.5+.085),wy-.88,wz,.29,.102,1.73);
        if(lit)bulb(side*(w*.5+.11),wy,wz+.22,0xffad52,2.7);
      }
      put('box',wood,side*.316*w,h+peak*.166,.13,.18,peak*.34,.26);
      put('box',wood,side*.213*w,h+peak*.285,.13,.16,peak*.57,.26);
    }
    // Wreath, ribbons and a brass step at the entrance.
    put('box',0x634539,0,.085,.28,w*.2,.17,.6);
    for(let j=0;j<12;j++){
      const a=j*full/12;
      put('bank',j%2?0x17543d:0x1a392a,.38*Math.sin(a),h*.267+.38*Math.cos(a),.11,.16,.16,.12);
      if(j%3===1)bulb(.37*Math.sin(a),h*.267+.37*Math.cos(a),.25,0xffcc51,.52);
    }
    for(const a of [-1,1])put('box',0xd52523,a*.116,h*.267-.4,.24,.22,.19,.09,a*.33);
    put('box',wood,0,h*.599,.42,w*.93,.22,1.1);
    put('box',wood,0,h*.599+.86,.95,w*.93,.11,.12);
    put('box',white,0,h*.599+.95,.95,w*.94,.12,.18);
    for(let j=-8;j<=8;j++) put('box',wood,j*w*.055,h*.599+.46,.95,.13,.83,.11);
    for(let j=-12;j<=12;j++){
      const x=j*w*.0365, y=h*.599+.79-.34*Math.abs(Math.sin(j*Math.PI/6));
      put('bank',0x164232,x,y,1.05,.29,.17,.14);
      bulb(x,y,1.21,j%3===0?0xff4a39:0xffce6d,.85);
    }
    put('disc',0xffd580,0,h+peak*.35,.03,.52,.52,1,0,0,0,bright);
    put('box',wood,0,h+peak*.35,.06,.08,1.08,.06);
    put('box',wood,0,h+peak*.35,.06,1.08,.08,.06);
    bulb(0,h+peak*.35,.12,0xffb153,3.8);
    const chimney=(i%2?1:-1)*w*.28;
    put('box',0x783f39,chimney,h+peak*.67,-4,.91,peak+.55,1.04);
    const lip=h+peak*1.17+.31;
    put('box',white,chimney,lip,-4,1.12,.23,1.25);
    put('box',iron,chimney,lip+.19,-4,.59,.22,.63);
    if(i%3!==1)air.flue(chimney,lip+.3,-4);
  }
  function church() {
    put('box',0xe6c499,0,7,-3.1,6.2,14,6.2);
    for(const side of [-1,1]){
      put('box',0x915649,side*2.82,7,.06,.36,14,.32);
      for(let i=0;i<2;i++) {
        const x=side*(.66+1.1*i);
        put('box',0x673b33,x,6.1,.04,.8,3.3,.12);
        put('box',0xffbf58,x,6.1,.12,.51,2.98,.1,0,0,0,bright);
      }
    }
    put('box',0x583132,0,1.65,.06,2.7,3.3,.18);
    for(const y of [4,8.55,13.76]) {
      put('box',0x5d3631,0,y-.12,-3.1,6.72,.38,6.72);
      put('box',white,0,y+.17,-3.1,6.83,.23,6.83);
    }
    for(let k=0;k<4;k++){
      const a=k*Math.PI/2;
      put('disc',0xffffff,3.22*Math.sin(a),11.1,3.22*Math.cos(a)-3.1,1.99,1.99,1,0,a,0,dial);
    }
    put('spire',0x1f3a48,0,15.1,-3.1,5.55,3.12,5.55,0,Math.PI/4);
    put('spire',white,0,15.49,-3.1,5.46,3.03,5.46,0,Math.PI/4);
    put('box',0x5d3631,0,17,-3.1,3.48,3.4,3.48);
    for (const x of [-.72,.72]) put('box',0xffcd72,x,17.13,-1.34,.76,1.8,.12,0,0,0,bright);
    put('spire',0x274351,0,22.04,-3.1,3.59,7.65,3.59,0,Math.PI/4);
    put('spire',white,0,22.57,-3.1,3.37,7.6,3.37,0,Math.PI/4);
    put('pole',0xcb994b,0,26.57,-3.1,.11,2.23,.11);
    put('ball',0xffd778,0,27.45,-3.1,.31,.31,.31,0,0,0,bright);
    bulb(0,27.5,-3.1,0xffd979,4.3);
    for(let j=-7;j<=7;j++) bulb(j*.49,14,.88,0xffbc52,1.05);
    tree(-4.54,.32,9);
    tree(4.48,.28,7.46);
  }
  let animateStreet
  if(track)animateStreet=buildStreet(track,{scene,world,put,bulb,chalet,church,pool,tree,random,iron,white,bright,painting,air})
  else{
  const count = 24;
  for(let i=0;i<count;i++) {
    const angle=i*full/count;
    anchor(angle,46.7+2.5*random());
    if(i===1) church(); else chalet(i);
    anchor(angle+Math.PI/count,46);
    tree(0,0,5.8+random()*4.6);
    tree(1.23,1,2.1+random()*2);
    for(let j=0;j<4;j++){
      anchor(angle+j*full/count/4,44.35+random()*.7);
      put('ball',white,0,-.26,0,2.4,.55+random()*.37,1.34);
    }

    // Brass lanterns and a scalloped string of bulbs along the kerb.
    anchor(angle+Math.PI/count,44.05);
    put('pole',iron,0,1.92,0,.085,3.84,.085);
    put('pole',iron,0,.52,0,.21,1.04,.21);
    put('pole',iron,0,3.7,0,.34,.15,.34);
    put('box',0xffdf8e,0,4.12,0,.47,.75,.47,0,0,0,bright);
    for(const side of [-1,1]) put('box',iron,side*.24,4.12,.24,.05,.84,.05);
    put('spire',iron,0,4.62,0,.58,.43,.58,0,Math.PI/4);
    put('spire',white,0,4.75,0,.56,.43,.56,0,Math.PI/4);
    bulb(0,4.1,.35,0xffb547,5.8);
    air.lamp(0,3.8,.08);
    pool(0,1.2,7.8,9);
    for(let j=0;j<24;j++) {
      const u=j/24;
      anchor(angle+(u-.5)*full/count,44.04);
      const y=3.66-3.7*u*(1-u);
      if(j%2===0) put('box',iron,.24,y+.019*(2*u-1),0,.97,.038,.033,3.7*(2*u-1)/11.5);
      bulb(0,y-.055,.06,[0xffc24b,0xffdc83,0xff614d,0x67ffde][j%4],1.25);
    }
  }
  // Lower the far tree line towards the saddle in the mountain panorama.
  // These rear silhouettes need about half the faces of a kerbside spruce.
  for(let j=0;j<132;j++){
    const a=full*j/132
    anchor(a,57+random()*15);
    const scale=.82+.18*THREE.MathUtils.smoothstep(1-Math.cos(a),0,.54)
    tree(0,0,(7+random()*10)*scale,true);
  }
  }
  const animateAir=air.build()
  const color = new THREE.Color();
  for (const {geometry, material, items:all} of batches.values()) {
    const groups=new Map()
    for(const pair of all){
      const e=pair[0].elements
      const id=track&&all.length>180?Math.floor(e[12]/105)+100*Math.floor(e[14]/105):0
      if(!groups.has(id))groups.set(id,[])
      groups.get(id).push(pair)
    }
    for(const items of groups.values()){
    const mesh = new THREE.InstancedMesh(geometry,material,items.length);
    items.forEach(([matrix,tint],i)=>{
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,color.set(tint));
    });
    scene.add(mesh);
    }
  }
  batches.clear();

  // Single-pass point sprites keep the decorative lights visible in motion
  // without a full-screen bloom pass. Depth testing hides occluded lights.
  const lights = new THREE.BufferGeometry();
  lights.setAttribute('position',new THREE.Float32BufferAttribute(lamps,3));
  lights.setAttribute('hue',new THREE.Float32BufferAttribute(hues,3));
  lights.setAttribute('size',new THREE.Float32BufferAttribute(sizes,1));
  const material = new THREE.ShaderMaterial({
    uniforms:{time:{value:0},pixels:{value:768},mood:air.mood},
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute float size;
      attribute vec3 hue;
      uniform float time, pixels;
      uniform vec3 mood;
      varying vec3 tint;
      varying float star;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        float d=max(.05,-eye.z);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(.5*size*pixels*projectionMatrix[1][1]/d,2.,256.);
        float twinkle=.84+.16*sin(time*2.2+position.x*8.+position.z*2.);
        tint=hue*twinkle*exp(-.00013*d*d)*(1.-mood.z*.49);
        star=smoothstep(2.4,4.3,size)*smoothstep(24.,64.,gl_PointSize);
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying float star;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=dot(p,p);
        float core=1.-smoothstep(.006,.022,r);
        float halo=.39*exp(-6.*r)+.5*exp(-36.*r);
        halo+=star*.26*exp(-35.*min(abs(p.x),abs(p.y))-3.8*r);
        gl_FragColor=vec4(tint+core*.28, min(1.,halo+core));
        #include <colorspace_fragment>
      }`
  });
  const twinkle = new THREE.Points(lights,material);
  twinkle.renderOrder=1;
  // The optional road reflection uses a smaller framebuffer. Scaling the
  // sprites against that target keeps the reflections the same apparent size.
  twinkle.layers.enable(1)
  twinkle.onBeforeRender=renderer=>{
    material.uniforms.pixels.value=renderer.getRenderTarget()?.height??renderer.domElement.height
  }
  scene.add(twinkle);
  const centre=new THREE.Vector3()
  const chunks=scene.children.filter(m=>m.isInstancedMesh)
  if(track)for(const m of chunks)m.computeBoundingSphere()
  return (t,camera)=>{
    animateAir(t)
    animateStreet?.(t)
    material.uniforms.time.value=t
    if(track)for(const m of chunks){
      const sphere=m.boundingSphere
      m.visible=centre.copy(sphere.center).distanceTo(camera.position)<sphere.radius+180
    }
  };
}
