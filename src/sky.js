import {fireworks} from "./fireworks.js"
import * as T from 'three'
import {addRidges, cloudField} from './horizon.js'

const tau = Math.PI * 2

// These presets drive the actual vehicle and scenery lights as well as the
// panorama. Colours in the custom sky shaders are in display space to match
// the road and the final lens pass.
const hours = {
  dusk:   {sky:0xd8e7ff, ground:0x8495ce, fill:1.54, key:0xffe5df, power:1.8,  rim:0xffae77, edge:1.74, fog:0x7082af},
  aurora: {sky:0xc3e5ff, ground:0x6476bb, fill:1.26, key:0xb1d4ff, power:1.55, rim:0x7affee, edge:1.32, fog:0x526b95},
  dawn:   {sky:0xfff3eb, ground:0x9faee3, fill:1.75, key:0xffecd2, power:2.08, rim:0xffa165, edge:1.87, fog:0x979dba}
}

function lighting(scene, mood) {
  const fill = new T.HemisphereLight(), key = new T.DirectionalLight(), rim = new T.DirectionalLight()
  key.position.set(16, 21, 12)
  rim.position.set(-6, 4, -18)
  scene.fog = new T.FogExp2(hours.dusk.fog, .01055)
  scene.add(fill, key, rim)
  const target = new T.Vector3(1, 0, 0), tint = new T.Color()
  const presets = Object.values(hours).map(row => {
    const colors = {}
    for (const id of ['sky','ground','key','rim','fog']) colors[id] = new T.Color(row[id])
    return colors
  })
  function mix(id, out) {
    const w = mood.value
    out.copy(presets[0][id]).multiplyScalar(w.x)
    out.add(tint.copy(presets[1][id]).multiplyScalar(w.y))
    out.add(tint.copy(presets[2][id]).multiplyScalar(w.z))
  }
  function intensity(id) {
    const {x,y,z} = mood.value
    return x * hours.dusk[id] + y * hours.aurora[id] + z * hours.dawn[id]
  }
  function apply() {
    mix('sky', fill.color)
    mix('ground', fill.groundColor)
    mix('key', key.color)
    mix('rim', rim.color)
    mix('fog', scene.fog.color)
    fill.intensity = intensity('fill')
    key.intensity = intensity('power')
    rim.intensity = intensity('edge')
  }
  let last
  apply()
  return {
    select(hour) {
      if (hour === 'aurora') target.set(0,1,0)
      else if (hour === 'dawn') target.set(0,0,1)
      else target.set(1,0,0)
      if (last === undefined) {
        mood.value.copy(target)
        apply()
      }
    },
    tick(t, reduce) {
      const dt = Math.max(0, t - (last ?? t))
      last = t
      if (mood.value.equals(target)) return
      mood.value.lerp(target, reduce ? 1 : 1 - Math.exp(-dt * 6.4))
      if (mood.value.distanceToSquared(target) < .00001) mood.value.copy(target)
      apply()
    }
  }
}

function skydome(mood, now, clouds) {
  const material = new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,
    uniforms:{mood, now, clouds},
    vertexShader:`
      varying vec3 p;
      void main(){
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 p;
      uniform float now;
      uniform vec3 mood;
      uniform sampler2D clouds;
      void main(){
        vec3 v=normalize(p);
        float h=max(0.,v.y);
        vec3 moon=normalize(vec3(.135,.142,-1.));
        float d=distance(v,moon);
        float halo=exp(-3.1*d);
        vec3 low=mood.x*vec3(.995,.59,.421)+mood.y*vec3(.158,.365,.455)+mood.z*vec3(1.,.731,.541);
        vec3 mid=mood.x*vec3(.415,.345,.614)+mood.y*vec3(.071,.118,.284)+mood.z*vec3(.604,.621,.824);
        vec3 high=mood.x*vec3(.038,.085,.257)+mood.y*vec3(.008,.024,.109)+mood.z*vec3(.236,.455,.729);
        vec3 sky=mix(low,mid,smoothstep(.062,.226,h));
        sky=mix(sky,high,smoothstep(.151,.36,h));
        sky*=1.-smoothstep(.32,.92,h)*(.61-.41*mood.z);
        sky+=halo*(mood.x*vec3(.194,.119,.072)+mood.y*vec3(.022,.066,.084)+mood.z*vec3(.25,.176,.095));

        // A translucent, slowly rippling curtain. Sampling the sky direction
        // avoids a visible wrap seam when orbiting through the full circle.
        float az=dot(v.xz,vec2(.914,.407));
        float t=now*.075;
        float fold=sin(az*8.+t)+.42*sin(az*19.-t);
        float w=h-.219-.043*fold-.027*cos(az*5.-t)+.046*mood.y;
        float ray=.67+.14*sin(az*86.+t*3.+h*6.)+.09*sin(az*174.-t);
        ray+=.23*texture2D(clouds,vec2(az*2.8+t*.055,h*.31)).r;
        float ribbon=smoothstep(-.012,.019,w)*(1.-smoothstep(.019,.179,w));
        float veil=smoothstep(-.065,.002,w)*(1.-smoothstep(.006,.077,w));
        float sh=w-.048-.028*sin(az*11.+t);
        float curtain=(ribbon*ray+.34*veil)*(.81+.18*fold);
        vec3 aurora=mix(vec3(.021,.598,.392),vec3(.333,.124,.48),.45+.41*sin(az*5.+t));
        aurora*=curtain;
        aurora+=vec3(.044,.219,.23)*smoothstep(-.015,.011,sh)*(1.-smoothstep(.011,.065,sh))*ray;
        sky+=aurora*(mood.x*.29+mood.y);

        // The field is projected onto a high horizontal cloud deck so
        // streaks become thinner towards the horizon.
        vec2 uv=v.xz*vec2(.17,.38)/(.142+h)+vec2(now*.0011,0.);
        float field=texture2D(clouds,uv).r;
        float fine=texture2D(clouds,uv*3.19+vec2(.21,now*.00096)).r;
        float stratus=smoothstep(.42,.69,field*.69+fine*.31);
        float cirrus=stratus*(1.-smoothstep(.18,.49,h))*(.61-.41*mood.y);
        vec3 cloudLight=mix(mid,low,.18+.74*halo)+.093;
        sky=mix(sky,cloudLight,cirrus);
        sky+=vec3(1.,.87,.72)*(.27*exp(-27.*d)+.13*exp(-9.*d));
        sky+=vec3(.039,.049,.072)*(1.-smoothstep(0.,.006,abs(d-.064)))*(1.-mood.z);
        float radius=.0215+mood.z*.005;
        float maria=texture2D(clouds,(v.xy-moon.xy)*12.+.37).r;
        vec3 disc=mix(vec3(.90,.944,.984),vec3(1.,.986,.881),1.-mood.y);
        disc*=1.-.15*(1.-mood.z)*smoothstep(.38,.65,maria);
        sky=mix(sky,disc,1.-smoothstep(radius-.00085,radius+.00085,d));
        gl_FragColor=vec4(sky,1.);
      }`
  })
  const sky = new T.Mesh(new T.SphereGeometry(302, 48, 28), material)
  // Opaque scenery rejects invisible sky pixels before the shader runs.
  sky.renderOrder = 90
  return sky
}

function stars(mood, now, random) {
  const vertices = [], values = []
  for (let i=0; i<2500; i++) {
    const a = random() * tau, y = .075 + random() * .925
    const r = 273 * Math.sqrt(1 - y * y)
    vertices.push(Math.cos(a)*r, 273*y, Math.sin(a)*r)
    values.push(random() ** 4, random())
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('light', new T.Float32BufferAttribute(values, 2))
  return new T.Points(geometry, new T.ShaderMaterial({
    uniforms:{mood,now}, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec2 light;
      uniform vec3 mood;
      uniform float now;
      varying vec3 tint;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        float high=smoothstep(.086,.28,position.y/273.);
        float gain=high*mood.x+mood.y;
        float sparkle=.86+.14*sin(now*1.3+light.y*31.);
        tint=mix(vec3(.77,.84,1.),vec3(1.,.86,.68),light.y)*gain*(.28+.67*light.x)*sparkle;
        gl_PointSize=1.45+light.x*2.1;
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        vec2 q=gl_PointCoord-.5;
        gl_FragColor=vec4(tint,1.-smoothstep(.002,.243,dot(q,q)));
      }`
  }))
}

function snowfall(scene, mood, now, random) {
  const snow = new T.BufferGeometry(), scale = {value:1}
  const flakes = [], count = innerWidth < 700 ? 3600 : 7000
  for (let i=0;i<count;i++) flakes.push(random()*48-24,random()*27-6,random()*48-24)
  snow.setAttribute('position',new T.Float32BufferAttribute(flakes,3))
  const dots = new T.Points(snow,new T.ShaderMaterial({
    uniforms:{now,scale,mood},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float now,scale;
      uniform vec3 mood;
      varying float a,glow,blur;
      void main(){
        vec3 p=position;
        float r=fract(p.x*73.28);
        p.x+=now*.56+sin(now*.88+p.z)*.75+.6*sin(now*.32+p.y);
        p.z+=sin(p.y+now*.48);
        p.y-=now*(.81+r);
        p=mod(p-cameraPosition+vec3(24.,9.,24.),vec3(48.,27.,48.))-vec3(24.,9.,24.);
        vec4 q=viewMatrix*vec4(p+cameraPosition,1.);
        gl_Position=projectionMatrix*q;
        blur=1.-smoothstep(1.,5.,-q.z);
        gl_PointSize=clamp((17.+r*r*42.)*scale/max(1.,-q.z),1.,17.+blur*10.);
        glow=.5+.5*sin(p.y*.9+p.x*.73+now*1.1);
        a=(.36+.44*r)*smoothstep(.62,2.7,-q.z)*(1.-smoothstep(17.,24.,length(p)));
        a*=1.-mood.z*.46-mood.y*.24;
      }`,
    fragmentShader:`
      varying float a,glow,blur;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        float d=dot(uv,uv);
        float halo=1.-smoothstep(.003,.25,d);
        float core=1.-smoothstep(.008,.081,d);
        gl_FragColor=vec4(mix(vec3(.75,.85,1.),vec3(1.,.956,.845),glow),
          a*(.37*halo+.63*core)*(1.-.56*blur));
      }`
  }))
  dots.frustumCulled=false
  dots.renderOrder=10
  scene.add(dots)
  return scale
}

export function atmosphere(scene) {
  let seed=1935
  function random(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const mood = {value:new T.Vector3(1,0,0)}, now = {value:0}
  scene.userData.alpineLight = mood
  const light = lighting(scene,mood)
  const backdrop = new T.Group()
  scene.add(backdrop)
  const starfield = stars(mood,now,random)
  const clouds = {value:cloudField(random)}
  backdrop.add(skydome(mood,now,clouds),starfield)
  const windows = addRidges(backdrop,mood,clouds,random)
  const scale = snowfall(scene,mood,now,random)
  const sparks = fireworks(backdrop,now,mood,random)
  function update(t,h,camera) {
    light.tick(t,reduced.matches)
    backdrop.position.copy(camera.position)
    now.value = reduced.matches ? 0 : t
    scale.value = h / 800
    starfield.visible = mood.value.z < .999
    sparks.visible = !reduced.matches && starfield.visible
    windows.opacity = .84 - mood.value.z * .55
  }
  update.setLight = light.select
  return update
}
