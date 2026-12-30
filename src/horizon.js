import * as T from 'three'

const tau = Math.PI * 2
const clamp = x => Math.max(0, Math.min(1, x))
const wave = x => 1 - Math.abs(2 * (x - Math.floor(x)) - 1)

// The same seamless field breaks up the cirrus, moon and aurora. Bake the
// octaves once, keeping the per-pixel sky cost low even in the wide camera.
export function cloudField(random) {
  const n = 256, field = new Float32Array(n * n)
  for (let f = 4, a = .42; f <= 128; f *= 2, a *= .61) {
    const lattice = Float32Array.from({length:f * f}, random)
    const mask = f - 1
    for (let y = 0; y < n; y++) {
      const v = y * f / n, iy = Math.floor(v), next = (iy + 1) & mask
      const dy = T.MathUtils.smoothstep(v - iy, 0, 1)
      for (let x = 0; x < n; x++) {
        const u = x * f / n, ix = Math.floor(u), j = (ix + 1) & mask
        const dx = T.MathUtils.smoothstep(u - ix, 0, 1)
        const top = lattice[iy * f + ix] * (1 - dx) + lattice[iy * f + j] * dx
        const bottom = lattice[next * f + ix] * (1 - dx) + lattice[next * f + j] * dx
        field[y * n + x] += a * (top + (bottom - top) * dy)
      }
    }
  }
  const texture = new T.DataTexture(Uint8Array.from(field, v => 255 * clamp(v)), n, n, T.RedFormat)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = texture.needsUpdate = true
  return texture
}

// A narrow saddle towards the start straight leaves a window for the moon.
// Elsewhere nested rocky spurs break the outline at several different scales.
function crest(u, layer) {
  const t = u * tau
  const offset = layer * .413
  const spur = wave(31 * u + .34 * Math.cos(9 * t) + offset)
  const peak = wave((14 - 3 * layer) * u + .27 * Math.sin(5 * t) + offset)
  const mass = .77 + .37 * wave(5 * u + offset)
  const jagged = .019 * wave(78 * u + offset) + .009 * wave(151 * u + offset)
    + .005 * wave(295 * u + offset)
  if (layer === 2) return .011 + .055 * peak + .023 * spur + .34 * jagged
  const base = layer ? .034 : .077, rise = layer ? .116 : .138
  const h = base + mass * (rise * peak + .048 * spur)
  const az = t > Math.PI ? t - tau : t
  const arch = Math.max(0, .158 - Math.abs(az + .104) * .415,
    .148 - Math.abs(az - .343) * .422, .134 - Math.abs(az + .409) * .27)
  const framed = Math.max(.066, arch) * (layer ? .73 : 1)
  const mix = T.MathUtils.smoothstep(Math.abs(az), .36, .63)
  return framed + (h - framed) * mix + jagged
}

// Three concentric, camera-relative belts. The faceted faces store sunlight,
// snow cover and aerial perspective instead of RGB so changing the hour never
// rebuilds the mesh. The last belt carries spruce silhouettes and hamlet lights.
export function addRidges(backdrop, mood, clouds, random) {
  const pts = [], tones = [], azimuth = [], windows = [], lights = []
  function at(u, h, r) { return [r * Math.sin(tau * u), r * h, -r * Math.cos(tau * u), u] }
  function face(a, b, c, sun, snow, haze) {
    for (const [x,y,z,u] of [a,b,c]) {
      pts.push(x,y,z)
      azimuth.push(u)
      tones.push(clamp(sun), clamp(snow), clamp(haze))
    }
  }
  for (const [layer, radius] of [238, 215, 192].entries()) {
    const steps = layer === 2 ? 768 : 1152
    const profile = Array.from({length:steps}, (_, i) => crest(i / steps, layer) + .003 * random())
    const height = i => profile[(i + steps) % steps]
    const rows = layer === 2 ? [0, .48, 1] : [0, .16, .38, .68, 1]
    const strip = i => {
      const u = i / steps, h = height(i)
      const shear = .0097 * Math.sin(u * tau * 11) + .0015 * Math.sin(u * tau * 39)
      return rows.map(v => {
        const fold = wave(53 * u + layer + v * .41)
        const k = v + Math.min(v, 1 - v) * (.48 * fold + .39 * random() - .45)
        const shift = shear * Math.sqrt(k) + .004 * Math.sin(k * 3.4)
        const y = k === 1 ? -.18 : h * (1 - k) - .038 * k
        return at(u + shift, y, radius - 8 * k)
      })
    }
    let left = strip(0)
    const last = left.map(([x,y,z,u]) => [x,y,z,u+1])
    for (let i = 0; i < steps; i++) {
      const right = i + 1 === steps ? last : strip(i + 1), u = i / steps, a = height(i), b = height(i + 1)
      const local = (b - a) * steps / tau
      const slope = (height(i + 7) - height(i - 6)) * steps / (tau * 13)
      const facing = .44 + .23 * local + .67 * slope + .11 * Math.cos(tau * u * 4)
      const depth = layer === 0 ? .38 : layer === 1 ? .14 : .015
      const ice = (a - .06) * 10.4 + .21 * random() - .18 * Math.abs(local)
      for (let j = 1; j < rows.length; j++) {
        const k = rows[j - 1]
        const spur = wave(71 * u + k * 1.75) + .36 * wave(188 * u + k * .55)
        const snow = layer === 2 ? 0 : ice - k * 1.88 - .75 * spur + .33
        const haze = depth + k * .46
        const sun = facing * (1 - k * .87) + k * (.5 * spur - .23)
        const [l, r] = random() > .5 ? [left, right] : [right, left]
        face(l[j-1], l[j], r[j-1], sun, snow, haze)
        face(l[j], r[j], r[j-1], sun * .72, snow - .24 - .42 * random(), haze + .044)
      }
      if (layer === 2) {
        for (let j = 0; j < 3; j++) {
          const f = (j + .5) / 3, x = u + f / steps, h = a + (b - a) * f
          face(at(x - .00035, h - .006, radius - 1), at(x + .00035, h - .006, radius - 1),
            at(x, h + .002 + random() * .011, radius - 1), .24 * random(), 0, .045)
        }
        if (a > .032 && wave(23 * u + .3) > .7) {
          const row = a * (.34 + random() * .22)
          for (let j = 0; j < 4; j++) {
            windows.push(...at(u + j / (4 * steps), row + random() * .006, radius - 10).slice(0,3))
            lights.push(1, .48 + random() * .32, .15 + random() * .29)
          }
        }
      }
      left = right
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  geometry.setAttribute('azimuth', new T.Float32BufferAttribute(azimuth, 1))
  geometry.setAttribute('tone', new T.BufferAttribute(Uint8Array.from(tones,t=>t*255), 3, true))
  const material = new T.ShaderMaterial({
    side:T.DoubleSide, uniforms:{mood,clouds},
    vertexShader:`
      attribute vec3 tone;
      attribute float azimuth;
      uniform vec3 mood;
      varying vec3 stone,frost,grain;
      void main(){
        vec3 rock=vec3(.118,.171,.305)+mood.y*vec3(-.07,-.069,-.106)+mood.z*vec3(.13,.13,.15);
        vec3 sun=vec3(.47,.405,.54)+mood.y*vec3(-.29,-.15,-.17)+mood.z*vec3(.25,.18,.09);
        vec3 ice=vec3(.435,.563,.79)+mood.y*vec3(-.23,-.18,-.22)+mood.z*vec3(.185,.141,.083);
        vec3 rim=vec3(1.,.745,.69)+mood.y*vec3(-.46,.10,.24)+mood.z*vec3(0.,.14,.13);
        vec3 mist=vec3(.656,.605,.755)+mood.y*vec3(-.46,-.28,-.32)+mood.z*vec3(.22,.145,.036);
        vec3 face=mix(rock,sun,tone.x);
        vec3 cap=mix(ice,rim,smoothstep(.09,.86,tone.x));
        stone=mix(face,mist,tone.z);
        frost=mix(cap,mist,tone.z);
        grain=vec3(azimuth*84.+.015*position.y,.031*position.y,tone.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D clouds;
      varying vec3 stone,frost,grain;
      void main(){
        float striation=texture2D(clouds,grain.xy).r-.5;
        float cover=smoothstep(.14,.8,grain.z+striation*1.94)*min(1.,grain.z*4.);
        gl_FragColor=vec4(mix(stone,frost,cover)+striation*.068,1.);
      }
    `
  })
  backdrop.add(new T.Mesh(geometry, material))
  const hamlets = new T.BufferGeometry()
  hamlets.setAttribute('position', new T.Float32BufferAttribute(windows, 3))
  hamlets.setAttribute('color', new T.Float32BufferAttribute(lights, 3))
  const glow = new T.PointsMaterial({
    vertexColors:true, size:.57, transparent:true, opacity:.85, fog:false,
    depthWrite:false, blending:T.AdditiveBlending
  })
  backdrop.add(new T.Points(hamlets, glow))
  return glow
}
