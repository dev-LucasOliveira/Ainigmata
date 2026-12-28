// A ilha inteira: terreno, mar, mata, praia, estação e a Ponta. Sul (+z) é a praia; leste (+x), o canal.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { createVisible } from './visible.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { smoothstep: ss, lerp, clamp } = THREE.MathUtils
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ss(x - i, 0, 1), v = ss(y - j, 0, 1); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) }
const fbm = (x, y) => vnoise(x, y) * .55 + vnoise(x * 2.1 + 9, y * 2.1) * .3 + vnoise(x * 4.3, y * 4.3 + 5) * .15
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }

export const ST = { x: 0, y: 4.72, z: -62 }, PIT = { x: 3, z: -36, rx: 5, rz: 3 }, PONTA = { x: 66, z: -8 }
const PATH = [[24, 4], [8, 2], [-14, 3], [-28, -3], [-36, -6.8], [-44, -3], [-57, 0]]
export function pathX(z) { for (let i = 1; i < PATH.length; i++) if (z >= PATH[i][0]) { const [a, x] = PATH[i - 1], [b, y] = PATH[i]; return lerp(x, y, ss(clamp((a - z) / (a - b), 0, 1), 0, 1)) } return 0 }
export const inland = (x, z) => (1 - Math.hypot(x / 42, (z + 30) / 54) - (fbm(x * .05 + 40, z * .05 + 40) - .5) * .1) * 46
export const pit = (x, z) => Math.hypot((x - PIT.x) / PIT.rx, (z - PIT.z) / PIT.rz)
export function height(x, z) {
  const d = inland(x, z), wood = ss(d, 11, 20)
  let y = d < 0 ? Math.max(d * .15, -5) : d < 14 ? d * .11 : 1.54 + (1 - Math.exp(-(d - 14) / 10)) * 2.6
  y += (fbm(x * .11, z * .11) - .5) * (.25 + wood * 1.8)
  y = lerp(y, d > 0 ? lerp(-5, 5, ss(d, 0, 2.6)) : -5, ss(-z, 68, 77))              // penhasco ao norte
  y = lerp(4.6, y, ss(Math.hypot(x - 2, z - ST.z), 13, 20))                             // pátio da estação
  y -= 4.6 * (1 - ss(pit(x, z), .5, 1))
  const p = Math.hypot(x - PONTA.x, z - PONTA.z) / 10
  return p < 1.2 ? Math.max(y, 2.9 * (1 - p * p) + (fbm(x * .3, z * .3) - .5) * .9) : y
}

export async function buildWorld(scene, { low, renderer }) {
  const base = import.meta.env.BASE_URL, loader = new GLTFLoader(), tl = new THREE.TextureLoader()
  const tex = (n, srgb) => tl.loadAsync(`${base}tex/${n}`).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = low ? 2 : 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t })
  const set = n => Promise.all([tex(`${n}_Diffuse.webp`, 1), tex(`${n}_nor_gl.webp`), tex(`${n}_arm.webp`)])
  const [nature, props, sand, leaves, mud, wall, floor, rust, storm] = await Promise.all([
    loader.loadAsync(`${base}models/nature.glb`), loader.loadAsync(`${base}models/props.glb`),
    ...['damp_beach_sand_02', 'forest_leaves_02', 'mud_forest', 'concrete_wall_008', 'damaged_concrete_floor', 'rusty_metal_02'].map(set), tex('approaching_storm.jpg', 1)])
  storm.mapping = THREE.EquirectangularReflectionMapping
  const time = { value: 0 }, solids = [], boxes = [], spots = {}, group = new THREE.Group(); scene.add(group)
  const solid = (x, z, r) => solids.push([x, z, r])

  // ---------- Céu ----------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { map: { value: storm }, time, flash: { value: 0 }, dawn: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,0.);gl_Position.z=gl_Position.w*.999999;}',
    fragmentShader: `uniform sampler2D map;uniform float time,flash,dawn;varying vec3 d;
      void main(){vec3 n=normalize(d);vec2 uv=vec2(atan(n.z,n.x)/6.28318+.5+time*.0006,asin(clamp(abs(n.y),0.,1.))/3.14159+.5);
      vec3 c=textureGrad(map,uv,vec2(.001,0.),vec2(0.,.001)).rgb;float l=dot(c,vec3(.3,.5,.2));
      vec3 night=l*l*vec3(.032,.052,.085)*1.5;
      float hor=exp(-max(n.y,0.)*5.),east=pow(max(dot(normalize(vec3(n.x,0.,n.z)),vec3(.95,0.,.31)),0.),2.);
      vec3 day=c*vec3(.42,.44,.52)*(.55+hor*.6)+vec3(1.,.5,.26)*hor*(.16+east*1.5)+vec3(.5,.2,.18)*l*(.15+east*.8);
      vec3 o=mix(night,day,dawn)+l*vec3(.55,.7,1.)*flash*(.35+.65*smoothstep(.2,.9,l));
      vec3 m=normalize(vec3(.8,.42,.12));vec3 m2=normalize(m+vec3(-.004,.006,.012));
      o+=smoothstep(.99982,.9999,dot(n,m))*smoothstep(.9999,.99978,dot(n,m2))*vec3(1.,.95,.8)*2.5*smoothstep(.45,.9,dawn);
      gl_FragColor=vec4(o,1.);}` }))
  sky.frustumCulled = false; scene.add(sky)
  const envScene = new THREE.Scene(), envSky = sky.clone(), pm = new THREE.PMREMGenerator(renderer); envScene.add(envSky)
  let env, envDawn = -1
  const refreshEnv = dawn => { if (Math.abs(dawn - envDawn) < .12) return; envDawn = dawn; const n = pm.fromScene(envScene, .02, 1, 500); env?.dispose(); env = n; scene.environment = n.texture }
  refreshEnv(0)

  const moon = new THREE.DirectionalLight(0x8fb0d8, .3); moon.position.set(46, 62, 18); moon.target.position.set(6, 0, -30); moon.castShadow = true
  Object.assign(moon.shadow.camera, { left: -68, right: 68, top: 62, bottom: -62, near: 1, far: 190 }); moon.shadow.mapSize.setScalar(low ? 2048 : 4096); moon.shadow.bias = -.0004; moon.shadow.normalBias = .06; moon.shadow.autoUpdate = false; moon.shadow.needsUpdate = true
  const inside = (x, z) => x > ST.x - 4.5 && x < ST.x + 8.5 && z > ST.z - 3.5 && z < ST.z + 3.5 && !(x > ST.x + 4.5 && z > ST.z + 2), visible = createVisible(moon, inside)

  // ---------- Vegetação e objetos ----------
  const parts = (gltf, name) => {
    const o = gltf.scene.getObjectByName(name); o.updateWorldMatrix(true, true); const list = []
    o.traverse(m => { if (m.isMesh) list.push([m.geometry.clone().applyMatrix4(m.matrixWorld), m.material]) })
    const b = new THREE.Box3(); list.forEach(([g]) => { g.computeBoundingBox(); b.union(g.boundingBox) })
    const c = b.getCenter(new THREE.Vector3()); return { list, c, b }
  }
  const wind = (m, leaf) => {
    if (m.userData.done) return m; m.userData.done = 1
    if (leaf) { m.transparent = false; m.alphaTest = .4; m.side = THREE.DoubleSide; m.depthWrite = true; m.roughness = Math.min(m.roughness, .62); if (m.color) m.color.multiplyScalar(.8) }
    m.onBeforeCompile = s => {
      s.uniforms.time = time
      if (leaf) {
        s.vertexShader = 'uniform float time;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
          vec3 wp=(instanceMatrix*vec4(position,1.)).xyz;float sw=min(position.y*.5,1.4);
          transformed+=vec3(sin(time*1.7+wp.x*.35+wp.z*.2)*.045+sin(time*6.+wp.x*3.+wp.y*2.)*.012,sin(time*4.3+wp.z*2.6)*.012,cos(time*1.4+wp.z*.4)*.035)*sw;
          #endif`)
        // folha fina: a luz que bate atrás atravessa
        s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(/(float dotNL = saturate\( dot\( geometryNormal, directLight\.direction \) \);)(\s*vec3 irradiance = dotNL \* directLight\.color;)/,
          '$1$2\nreflectedLight.directDiffuse += saturate(dot(-geometryNormal, directLight.direction)) * directLight.color * material.diffuseColor * vec3(.34,.46,.13);'))
      }
    }
    return m
  }
  const isLeaf = m => /leaves|fern|shrub/.test(m.name)
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3()
  /** Espalha cópias em blocos de 22 m; visible.js escolhe, bloco a bloco e planta a planta, o que desenhar. */
  function scatter(name, items, { far = 62, shadow = true, sink = 0, reflect = true } = {}) {
    const { list, c, b } = parts(nature, name), by = new Map()
    for (const it of items) { const k = `${Math.floor(it.x / 22)},${Math.floor(it.z / 22)}`; by.has(k) ? by.get(k).push(it) : by.set(k, [it]) }
    for (const [g] of list) g.translate(-c.x, -b.min.y - sink, -c.z)
    // perto: planta inteira, com sombra projetada pela versão leve; longe: só a versão leve
    const light = nature.scene.getObjectByName(name + '_far') ? parts(nature, name + '_far').list : null; light?.forEach(([g]) => g.translate(-c.x, -b.min.y - sink, -c.z))
    for (const cell of by.values()) { const ms = cell.map(it => _m.compose(_p.set(it.x, it.y ?? height(it.x, it.z), it.z), _q.setFromEuler(_e.set(it.tx ?? 0, it.r ?? rnd() * 6.28, it.tz ?? 0)), _s.setScalar(it.s ?? 1)).clone())
      const make = (g, mat, cast) => { const im = new THREE.InstancedMesh(g, wind(mat, isLeaf(mat)), ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = cast; im.receiveShadow = true; if (!reflect) im.layers.set(1); im.computeBoundingSphere(); group.add(im); return im }
      const full = list.map(([g, mat]) => make(g, mat, shadow && !light)), lite = (light ?? []).map(([g, mat]) => make(g, mat, shadow))
      visible.addCell(full, lite, { far, near: low ? 10 : 18, shadow, reflect })
    }
  }
  const clear = (x, z, r) => Math.hypot(x, z) && Math.abs(x - pathX(z)) > r && Math.hypot(x - 2, z - ST.z) > 12.5 + r && pit(x, z) > 1.25 && Math.hypot(x + 22, z + 16) > 3 + r && Math.hypot(x - 15, z - 8) > 4 + r && Math.hypot(x + 9, z + 74) > 2.5 + r
  const place = (n, min, r, gap, fn) => { const out = []; for (let k = 0; k < n * 40 && out.length < n; k++) { const x = -42 + rnd() * 84, z = -84 + rnd() * 108; if (inland(x, z) < min || !clear(x, z, r) || out.some(o => Math.hypot(o.x - x, o.z - z) < gap)) continue; out.push({ x, z, ...fn() }) } return out }
  const q = low ? .5 : 1
  const trees = place(Math.round(74 * (low ? .75 : 1)), 13.5, 2, 4.6, () => ({ s: 1.5 + rnd() * .95, tx: (rnd() - .5) * .14, tz: (rnd() - .5) * .14 }))
  trees.forEach(t => solid(t.x, t.z, .24 * t.s))
  scatter('tree_a', trees.filter((_, i) => i % 2), { sink: .08 }); scatter('tree_b', trees.filter((_, i) => !(i % 2)), { sink: .08 })
  const bushes = place(150 * q, 11.5, 1.1, 1.3, () => ({ s: .8 + rnd() * .9 }))
  scatter('bush_a', bushes.filter((_, i) => i % 2), { far: 36 }); scatter('bush_b', bushes.filter((_, i) => !(i % 2)), { far: 36 })
  const low1 = place(420 * q, 12, .9, .6, () => ({ s: .8 + rnd() * 1.1 }));['fern_a', 'fern_b', 'fern_c'].forEach((n, k) => scatter(n, low1.filter((_, i) => i % 3 === k), { far: 24, reflect: false }))
  scatter('weed', place(260 * q, 10.5, .7, .4, () => ({ s: .9 + rnd() * 1.1 })), { far: 26, shadow: false, reflect: false })
  const rootsAt = place(10, 15, 1.6, 7, () => ({ s: .7 + rnd() * .4 })); rootsAt.forEach(t => solid(t.x, t.z, 1.2 * t.s)); scatter('roots', [...rootsAt, { x: -9, z: -75, s: 1, r: 0 }], { sink: .1 }); solid(-9, -75.6, 1.3)
  const logs = [{ x: -8, z: 14, r: .5 }, { x: 24, z: 6, r: 2 }, { x: -24, z: -19, r: 1.2, s: 1.1 }, { x: 10, z: -20, r: 2.4 }]; logs.forEach(l => solid(l.x, l.z, 1)); scatter('dead_trunk', logs, { sink: .15 })
  scatter('branch_a', place(50 * q, 5, .8, 2, () => ({ s: .9 + rnd() })), { far: 30, reflect: false }); scatter('branch_b', place(50 * q, 5, .8, 2, () => ({ s: .9 + rnd() })), { far: 30, reflect: false })
  const rk = { rock_1: [], rock_3: [], rock_4: [], rock_5: [] }, names = Object.keys(rk)
  const rock = (x, z, s, sink = .35, r = s) => { rk[names[Math.floor(rnd() * 4)]].push({ x, z, s, y: height(x, z) - sink * s, tx: rnd() * .3, tz: rnd() * .3 }); if (r) solid(x, z, r * .95) }
  for (let a = 0; a < 6.28; a += .33) rock(PONTA.x + Math.cos(a) * (6 + rnd() * 3), PONTA.z + Math.sin(a) * (6 + rnd() * 3), 1.1 + rnd() * 1.5)
  rock(PONTA.x + 1, PONTA.z - 1, 2.4, .1);[[-34, 4], [-36, -6], [32, 14], [37, -22], [40, -34], [-40, -26], [-30, 16], [28, 19], [9, 25], [41, -2], [40, -14]].forEach(([x, z]) => { rock(x, z, .8 + rnd() * 1.1); rock(x + rnd() * 3, z + rnd() * 3, .3 + rnd() * .5) })
  for (let a = 0; a < 6.28; a += .5) { const x = PIT.x + Math.cos(a) * (PIT.rx + .1), z = PIT.z + Math.sin(a) * (PIT.rz + .1); rock(x, z, .25 + rnd() * .35, .3, 0) }
  for (let x = -34; x < 36; x += 5) { const z = -80 + Math.abs(x) * .3 + rnd() * 2; rock(x, z, 1.2 + rnd() * 1.2, .55, 0) }
  for (const n of names) scatter(n, rk[n])

  const box3 = new THREE.Box3()
  function prop(name, x, y, z, r = 0, s = 1, { tx = 0, tz = 0, base = true, shadow = true, parent = group } = {}) {
    const { list, c, b } = parts(props, name), g = new THREE.Group()
    for (const [geo, mat] of list) {
      geo.translate(-c.x, base ? -b.min.y : -c.y, -c.z)
      if (/glass/.test(mat.name)) { mat.transmission = 0; mat.transparent = true; mat.opacity = Math.min(mat.opacity, .18); mat.depthWrite = false }
      const m = new THREE.Mesh(geo, mat); m.castShadow = shadow && !mat.transparent; m.receiveShadow = true; g.add(m)
    }
    g.position.set(x, y, z); g.rotation.set(tx, r, tz, 'YXZ'); g.scale.setScalar(s); parent.add(g); return g
  }
  const at = (x, z, dy = 0) => [x, height(x, z) + dy, z]

  // ---------- Terreno ----------
  const N = low ? 170 : 250, SIZE = 176, geo = new THREE.PlaneGeometry(SIZE, SIZE, N, N).rotateX(-Math.PI / 2).translate(10, 0, -28), P = geo.attributes.position, W = new Float32Array(P.count * 4)
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), y = height(x, z); P.setY(i, y)
    const d = inland(x, z), yard = 1 - ss(Math.hypot(x - 2, z - ST.z), 9, 15), pd = z < 12 ? 1 - ss(Math.abs(x - pathX(z)), .7, 2.4) : 0
    const mudW = clamp(Math.max(yard, pd * ss(d, 9, 13), 1 - ss(pit(x, z), .7, 1.4)), 0, 1)
    let ao = 1; for (const t of trees) { const k = Math.hypot(t.x - x, t.z - z) / (t.s * 1.9); if (k < 1) ao *= .55 + .45 * k }
    W.set([ss(d, 9.5, 14), mudW, 1 - ss(y, .25, .95), ao * (pit(x, z) < 1 ? .5 : 1)], i * 4)
  }
  geo.setAttribute('w', new THREE.BufferAttribute(W, 4)); geo.computeVertexNormals()
  const ground = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), wetness = { value: 1 }, tide = { value: 0 }
  ground.onBeforeCompile = s => {
    Object.assign(s.uniforms, { time, wetness, tide });[['s', sand], ['l', leaves], ['m', mud]].forEach(([k, t]) => ['D', 'N', 'A'].forEach((c, i) => { s.uniforms[k + c] = { value: t[i] } }))
    s.vertexShader = 'attribute vec4 w;varying vec4 vW;varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=w;vP=position;')
    s.fragmentShader = `uniform sampler2D sD,sN,sA,lD,lN,lA,mD,mN,mA;uniform float time,wetness,tide;varying vec4 vW;varying vec3 vP;vec3 gN;vec3 gA;float gPud;
      float hh(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
      float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
      vec2 drop(vec2 p){vec2 i=floor(p),f=fract(p)-.5;float h=hh(i),t=fract(time*1.3+h*7.),d=length(f+vec2(h-.5,fract(h*9.)-.5)*.4);return normalize(f+.001)*sin((d-t*.45)*48.)*smoothstep(.07,0.,abs(d-t*.45))*(1.-t);}
      ` + s.fragmentShader.replace('#include <map_fragment>', `
      vec2 u=vP.xz*.42,u2=vP.zx*.13+.37;float n1=nn(vP.xz*.9)*.6+nn(vP.xz*3.7)*.4,n2=nn(vP.xz*.35+7.);
      vec3 a1=texture2D(sD,u).rgb,a2=texture2D(lD,u*.8).rgb,a3=texture2D(mD,u*.8).rgb;
      a1=mix(a1,texture2D(sD,u2).rgb,.45);a2=mix(a2,texture2D(lD,u2*1.7).rgb,n2*.7);
      float wl=smoothstep(.3,.7,vW.x+(n1-.5)*.8),wm=smoothstep(.3,.7,vW.y+(n1-.5)*.7);
      diffuseColor.rgb=mix(mix(a1,a2,wl),a3,wm);
      gN=mix(mix(texture2D(sN,u).xyz,texture2D(lN,u*.8).xyz,wl),texture2D(mN,u*.8).xyz,wm)*2.-1.;
      gA=mix(mix(texture2D(sA,u).rgb,texture2D(lA,u*.8).rgb,wl),texture2D(mA,u*.8).rgb,wm);
      float shore=smoothstep(.55,-.05,vP.y-tide-.12+(n1-.5)*.12);
      gPud=smoothstep(.56,.7,n2*.75+nn(vP.xz*.8+3.)*.35-gA.r*.08)*max(wm,(1.-wl)*.35)*wetness*smoothstep(.9,.985,normalize(cross(dFdx(vP),dFdy(vP))).y*sign(normalize(cross(dFdx(vP),dFdy(vP))).y));
      float damp=max(shore,wetness*.55);diffuseColor.rgb*=mix(1.,.5,damp)*mix(1.,.5,gPud)*vW.w*mix(.55,1.,gA.r);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(gA.g,gA.g*.55,damp);roughnessFactor=mix(roughnessFactor,.24,shore*.8);roughnessFactor=mix(roughnessFactor,.05,gPud);')
      .replace('#include <normal_fragment_maps>', `vec3 wn=vec3(gN.x,0.,-gN.y)*mix(1.1,.35,shore)*(1.-gPud);vec2 rp=(drop(vP.xz*3.)+drop(vP.zx*2.3+4.))*.14*wetness;
      wn.xz+=rp*max(gPud,shore*.3);normal=normalize(normal+(viewMatrix*vec4(wn,0.)).xyz);`)
  }
  const land = new THREE.Mesh(geo, ground); land.receiveShadow = true; scene.add(land)

  // ---------- Mar ----------
  const M = low ? 90 : 150, wg = new THREE.PlaneGeometry(300, 300, M, M), wp = wg.attributes.position, dep = new Float32Array(wp.count)
  for (let i = 0; i < wp.count; i++) { // malha mais densa perto da ilha
    let x = wp.getX(i) / 150, y = wp.getY(i) / 150; x = (x * .45 + x * Math.abs(x) * .55) * 340 + Math.pow(x, 15) * 500; y = (y * .45 + y * Math.abs(y) * .55) * 340 + Math.pow(y, 15) * 500
    wp.setXY(i, x, y); dep[i] = height(x + 10, -y - 28)
  }
  wg.setAttribute('ground', new THREE.BufferAttribute(dep, 1))
  const seaU = { light: { value: new THREE.Vector3() }, lightDir: { value: new THREE.Vector3(0, 0, -1) }, lightOn: { value: 1 }, flash: sky.material.uniforms.flash, dawn: sky.material.uniforms.dawn }
  const sea = new Reflector(wg, { textureWidth: low ? 256 : 640, textureHeight: low ? 256 : 640, multisample: 0, clipBias: .02, shader: {
    name: 'Mar', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
    vertexShader: `uniform mat4 textureMatrix;uniform float time;attribute float ground;varying vec4 vU;varying vec3 vP;varying float vG;
      void main(){vec3 p=position;float k=smoothstep(0.,-1.6,ground);p.z+=(sin(p.x*.23+time*.9)*.5+sin(p.y*.31-time*1.15+p.x*.1)*.5)*.16*k+sin(time*.55+p.x*.05)*.07;
      vU=textureMatrix*vec4(p,1.);vP=(modelMatrix*vec4(p,1.)).xyz;vG=ground;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float time,lightOn,flash,dawn;uniform vec3 light,lightDir;varying vec4 vU;varying vec3 vP;varying float vG;
      float hh(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
      float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
      float w(vec2 p){return nn(p*.5+time*vec2(.25,.35))*.55+nn(p*1.3-time*vec2(.5,.3))*.28+nn(p*3.1+time*vec2(.6,-.7))*.12+nn(p*7.+time)*.05;}
      void main(){float e=.09,c=w(vP.xz);vec3 V=cameraPosition-vP;float D=length(V);V/=D;
      vec3 N=normalize(vec3((c-w(vP.xz+vec2(e,0.)))*2.6/(1.+D*.02),e*2.2,(c-w(vP.xz+vec2(0.,e)))*2.6/(1.+D*.02)));
      float F=.03+.97*pow(1.-max(dot(N,V),0.),5.);
      vec2 uv=vU.xy/vU.w+N.xz*.09;vec3 R=texture2D(tDiffuse,clamp(uv,.002,.998)).rgb;
      float d=vP.y-vG;vec3 deep=mix(vec3(.004,.012,.018),vec3(.03,.06,.075),dawn)+flash*vec3(.03,.05,.07);
      vec3 col=mix(deep,R,F);
      vec3 L=light-vP;float l=length(L);L/=l;float cone=smoothstep(.86,.97,dot(-L,lightDir))*lightOn/(1.+l*l*.03);
      col+=pow(max(dot(N,normalize(L+V)),0.),220.)*cone*vec3(9.,8.,6.5)+deep*cone*14.*max(dot(N,L),0.);
      vec2 q=vP.xz+vec2(nn(vP.xz*.9+time*.2),nn(vP.xz*.9+7.-time*.17))*1.4;float br=sin(d*7.-time*1.1+nn(vP.xz*.5)*5.)*.5+.5;
      float lace=1.-abs(nn(q*1.7)*2.-1.),fine=1.-abs(nn(q*5.3+3.)*2.-1.),bub=nn(vP.xz*23.);float fn=pow(lace,5.)*.7+pow(fine,4.)*.4;
      float foam=(fn*(.45+br*.75)*smoothstep(1.2,.05,d)+smoothstep(.16,.02,d)*.45*(.4+fn))*(.5+bub*.7)+smoothstep(.72,.8,c)*.3*fn*smoothstep(1.,3.,d);
      col=mix(col,vec3(.5,.56,.6)*(.05+dawn*.4+cone*.42+flash*.6),clamp(foam,0.,.8));
      gl_FragColor=vec4(col,clamp(smoothstep(0.,.9,d)*.75+smoothstep(1.2,3.,d)*.25+F*.6+foam*.6,0.,.97+.03*smoothstep(1.5,3.,d))*smoothstep(0.,.14,d+(bub-.5)*.05));}` } })
  Object.assign(sea.material.uniforms, seaU, { time }); sea.material.transparent = true; sea.rotation.x = -Math.PI / 2; sea.position.set(10, 0, -28); sea.renderOrder = 2; scene.add(sea)

  // ---------- Materiais e caixas com textura em metros ----------
  const std = ([map, normalMap, arm], o = {}) => new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: arm, aoMap: arm, metalnessMap: o.metalness ? arm : null, ...o })
  const mWall = std(wall, { color: 0x8c9088 }), mFloor = std(floor, { color: 0x8d8d88, roughness: .7 }), mRust = std(rust, { metalness: .7, color: 0xa09a94 }), mWood = std(rust, { color: 0x4a4138, roughness: 1 }), mDark = new THREE.MeshStandardMaterial({ color: 0x15181a, roughness: .5, metalness: .6 })
  // tinta velha: barra verde até a cintura, infiltração escorrendo do teto e mofo subindo do chão
  mWall.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPaint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint=(modelMatrix*vec4(position,1.)).xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPaint;float ph(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}float pn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      {float y=vPaint.y-${ST.y.toFixed(2)},u=vPaint.x+vPaint.z,a=pn(vec2(u*2.3,y*2.))*.6+pn(vec2(u*9.,y*8.))*.4,run=pn(vec2(u*5.,y*.35))*.65+pn(vec2(u*17.,y*.8))*.35;
      float band=smoothstep(1.27,1.24,y);diffuseColor.rgb*=mix(vec3(1.),vec3(.34,.48,.42),band*smoothstep(.27,.33,a+.06));diffuseColor.rgb*=1.-.35*smoothstep(1.235,1.25,y)*smoothstep(1.275,1.26,y);
      diffuseColor.rgb*=1.-.55*smoothstep(.5,.78,run)*smoothstep(.6,2.9,y);diffuseColor.rgb*=mix(vec3(1.),vec3(.35,.36,.27),smoothstep(.55,.0,y+a*.5-.2));diffuseColor.rgb*=.72+a*.45;}`) }
  function cube(w, h, d, x, y, z, mat, { r = 0, scale = .5, hit = false, wall = false, parent = group, shadow = true } = {}) {
    const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) { const X = p.getX(i) + x, Y = p.getY(i) + y, Z = p.getZ(i) + z; Math.abs(n.getY(i)) > .5 ? uv.setXY(i, X * scale, Z * scale) : Math.abs(n.getX(i)) > .5 ? uv.setXY(i, Z * scale, Y * scale) : uv.setXY(i, X * scale, Y * scale) }
    const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.rotation.y = r; m.castShadow = shadow; m.receiveShadow = true; m.userData.wall = wall; parent.add(m)
    if (hit) boxes.push(m.userData.box = [x - w / 2, x + w / 2, z - d / 2, z + d / 2]); return m
  }
  const canvasTex = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }

  // ---------- Luzes ----------
  const point = (color, x, y, z, dist) => { const l = new THREE.PointLight(color, 0, dist, 2); l.position.set(x, y, z); scene.add(l); return l }
  const hemi = new THREE.HemisphereLight(0x7f9cc0, 0x1a1c18, .12); scene.add(moon, moon.target, hemi)

  // ---------- Acampamento ----------
  const F = { x: 15, z: 8 }; prop('firepit', ...at(F.x, F.z, -.1), 0, 1); solid(F.x, F.z, .8)
  const fire = point(0xff8a3c, F.x, height(F.x, F.z) + .75, F.z, 24), flames = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5).translate(0, .75, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { time, power: { value: .1 } },
    vertexShader: `varying vec2 v;void main(){v=uv;vec4 c=modelMatrix*vec4(0.,position.y,0.,1.);vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));c.xyz+=r*position.x;gl_Position=projectionMatrix*viewMatrix*c;}`,
    fragmentShader: `uniform float time,power;varying vec2 v;float hh(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
      void main(){float n=nn(vec2(v.x*5.,v.y*4.-time*3.4))*.65+nn(vec2(v.x*11.,v.y*8.-time*6.))*.35;float x=abs(v.x-.5+(n-.5)*.3*v.y)*2.;float f=smoothstep(.0,.55,(1.-x*(1.1+v.y*1.4))*(1.-v.y*(1.7-power*.75))-n*.55*v.y-.12);
      gl_FragColor=vec4(mix(vec3(1.,.22,.03),vec3(1.,.75,.3),f)*f*4.*power*smoothstep(0.,.08,v.y),f);}` }))
  flames.position.set(F.x, height(F.x, F.z) + .02, F.z); scene.add(flames)
  const embers = new THREE.Mesh(new THREE.CircleGeometry(.36, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0b0806, emissive: 0xff4a12, emissiveIntensity: .8, emissiveMap: canvasTex(128, 128, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 170; i++) { c.fillStyle = `rgba(255,255,255,${rnd() * .8})`; const r = rnd() * 52, a = rnd() * 6.28; c.fillRect(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 2 + rnd() * 7, 2 + rnd() * 5) } }) })); embers.position.set(F.x, height(F.x, F.z) + .13, F.z); group.add(embers)
  const tarp = new THREE.PlaneGeometry(4.4, 3.6, 24, 20); { const p = tarp.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 2.2, y = p.getY(i) / 1.8; p.setZ(i, -.34 * (1 - x * x) * (1 - y * y) * 1.2 + Math.sin(x * 7 + y * 3) * .025 + Math.sin(y * 11) * .015) } tarp.computeVertexNormals() }
  const cloth = canvasTex(512, 512, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#9d4322' : '#a49c8b'; c.fillRect(i * 64, 0, 64, h) } for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(30,26,18,${rnd() * .13})`; c.beginPath(); c.arc(rnd() * w, rnd() * h, rnd() * 22, 0, 7); c.fill() } c.strokeStyle = '#0003'; for (let i = 0; i < 512; i += 4) c.strokeRect(0, i, w, .5) })
  const T = { x: 18.6, z: 5.6 }, tm = new THREE.Mesh(tarp, new THREE.MeshStandardMaterial({ map: cloth, side: THREE.DoubleSide, roughness: .75 })); tm.position.set(T.x, height(T.x, T.z) + 2.1, T.z); tm.rotation.set(-Math.PI / 2 + .2, 0, -.3, 'YXZ'); tm.castShadow = tm.receiveShadow = true; group.add(tm)
  for (const [x, z] of [[-2, 1.8], [2.1, 1.5], [-2.1, -1.3], [1.9, -1.8]]) { const X = T.x + x, Z = T.z + z, m = new THREE.Mesh(new THREE.CylinderGeometry(.035, .05, 2.6, 7), mWood); m.position.set(X, height(X, Z) + 1, Z); m.rotation.z = x * .04; m.castShadow = true; group.add(m) }
  prop('suitcase', ...at(19.8, 5.2), .6, 1); solid(19.8, 5.2, .45); prop('crate_a', ...at(17.4, 4.6), -.4, 1); solid(17.4, 4.6, .55); prop('binder', ...at(17.4, 4.6, .31), .7, 1)
  const radio = prop('radio', ...at(16.9, 9.6), -2.4, .8); solid(16.9, 9.6, .3)
  const marks = new THREE.Mesh(new THREE.PlaneGeometry(.8, .4), new THREE.MeshStandardMaterial({ transparent: true, map: canvasTex(256, 128, c => { c.strokeStyle = '#d9d2c0'; c.lineWidth = 4; for (let i = 0; i < 11; i++) { const g = Math.floor(i / 5), k = i % 5; c.beginPath(); if (k < 4) { c.moveTo(20 + g * 85 + k * 15, 30 + rnd() * 8); c.lineTo(18 + g * 85 + k * 15 + rnd() * 5, 98) } else { c.moveTo(12 + g * 85, 90); c.lineTo(78 + g * 85, 40) } c.stroke() } }), roughness: .9 }))
  cube(1.1, .62, .5, 13.2, height(13.2, 6.7) + .2, 6.7, std(rust, { color: 0x3c3a36, roughness: 1 }), { r: .55 }); marks.position.set(13.2 + .137 + .002, height(13.2, 6.7) + .26, 6.7 + .222); marks.rotation.y = .55; group.add(marks); solid(13.2, 6.7, .6)

  // ---------- Praia: pegadas e cauda do avião ----------
  const foot = canvasTex(64, 128, c => { c.filter = 'blur(3px)'; c.fillStyle = '#0a0805'; c.beginPath(); c.ellipse(32, 40, 15, 28, 0, 0, 7); c.ellipse(32, 98, 12, 17, 0, 0, 7); c.fill() })
  const fm = new THREE.MeshStandardMaterial({ map: foot, transparent: true, opacity: .62, roughness: .25, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: false })
  for (let i = 0; i < 26; i++) { const z = 11.5 + i * .62, x = 6.5 - i * .09 + (i % 2 ? .13 : -.13), m = new THREE.Mesh(new THREE.PlaneGeometry(.15, .33).rotateX(-Math.PI / 2).rotateY(Math.PI), fm); m.position.set(x, height(x, z) + .025, z); m.rotation.set(.11, rnd() * .2 - .1, 0); m.renderOrder = 1; group.add(m) }
  const tail = new THREE.Group(), skin = canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = '#a9aca8'; c.fillRect(0, 0, w, h); c.fillStyle = '#8c3a22'; c.fillRect(0, 120, w, 26); c.fillRect(0, 366, w, 26); c.strokeStyle = '#4a4d4c'; c.lineWidth = 1.5; for (let i = 0; i < w; i += 85) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke() } for (let j = 0; j < h; j += 64) { c.beginPath(); c.moveTo(0, j); c.lineTo(w, j); c.stroke() }
    c.fillStyle = '#6b6e6c'; for (let i = 4; i < w; i += 85) for (let j = 0; j < h; j += 8) c.fillRect(i, j, 2, 2)
    for (let i = 0; i < 1500; i++) { c.fillStyle = `rgba(${40 + rnd() * 50},${28 + rnd() * 25},18,${rnd() * .16})`; c.fillRect(rnd() * w, rnd() * h, rnd() * 9, 6 + rnd() * 70) }
    for (const y of [72, 440]) for (let i = 60; i < w - 60; i += 128) { c.clearRect(i, y - 24, 34, 48); c.strokeStyle = '#333'; c.lineWidth = 5; c.strokeRect(i, y - 24, 34, 48) } })
  const mSkin = new THREE.MeshStandardMaterial({ map: skin, alphaTest: .5, side: THREE.DoubleSide, color: 0xb0b4b4, metalness: .35, roughness: .6, normalMap: rust[1], normalScale: new THREE.Vector2(.5, .5) })
  const hull = new THREE.CylinderGeometry(1.75, .75, 10, 48, 24, true); { const p = hull.attributes.position, uv = hull.attributes.uv; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = ss(y, 1, 5); const dent = (vnoise(p.getX(i) * 1.6 + 5, y * 1.3) - .5) * .28 * (.4 + k); p.setX(i, p.getX(i) * (1 + dent)); p.setZ(i, p.getZ(i) * (1 + dent)); if (y > 4.9) p.setY(i, y + (vnoise(uv.getX(i) * 40, 3) - .7) * 1.6); uv.setXY(i, uv.getY(i), uv.getX(i)) } hull.computeVertexNormals() }
  const hm = new THREE.Mesh(hull, mSkin); hm.rotation.z = -Math.PI / 2; hm.castShadow = hm.receiveShadow = true; tail.add(hm)
  const fin = new THREE.Shape([[0, 0], [2.6, 0], [1, 3.4], [-.3, 3.4]].map(p => new THREE.Vector2(...p))), fg = new THREE.ExtrudeGeometry(fin, { depth: .14, bevelSize: .06, bevelThickness: .05 }), mFin = std(rust, { color: 0xb8bab4, metalness: .5 }), f1 = new THREE.Mesh(fg, mFin); f1.position.set(-4.8, .75, -.07); const f2 = f1.clone(); f2.scale.set(.8, .75, 1); f2.rotation.x = Math.PI / 2; f2.position.set(-4.7, .1, .6); tail.add(f1, f2); f1.castShadow = f2.castShadow = true
  const deck = cube(8, .08, 2.6, .8, -.95, 0, mFloor, { parent: tail }); deck.receiveShadow = true
  const mSeat = new THREE.MeshStandardMaterial({ color: 0x27394a, roughness: .85, normalMap: mud[1], normalScale: new THREE.Vector2(.3, .3) })
  for (const [x, z] of [[2.9, .7], [1.7, .7], [1.7, -.7], [.5, .7], [.5, -.7]]) { const g = new THREE.Group(), a = new THREE.Mesh(new RoundedBoxGeometry(.5, .16, .52, 3, .05), mSeat), b = new THREE.Mesh(new RoundedBoxGeometry(.14, .8, .5, 3, .06), mSeat); a.position.y = .42; b.position.set(-.27, .82, 0); b.rotation.z = .14; g.add(a, b); cube(.05, .4, .4, 0, .2, 0, mDark, { parent: g }); g.position.set(x, -.92, z); g.rotation.z = rnd() * .1; g.children.forEach(m => { m.castShadow = true }); tail.add(g) }
  tail.position.set(-20, height(-20, 21) + 1.05, 21); tail.rotation.set(.16, -.55, .1); group.add(tail);[[-23.5, 18.8, 1.4], [-21.6, 20, 1.5], [-19.6, 21.2, 1.5]].forEach(s => solid(...s))
  prop('jacket', ...at(-13, 17, .08), .4, 1, { tx: -1.45 })

  // ---------- Mata: armadilha e lampião ----------
  prop('crate_a', ...at(-22.4, -17.4), .5, .7); solid(-22.4, -17.4, .4)
  const berry = new THREE.MeshStandardMaterial({ color: 0x24407e, roughness: .25 }), bg = new THREE.SphereGeometry(.028, 8, 6), berries = new THREE.InstancedMesh(bg, berry, 60); for (let i = 0; i < 60; i++) { const a = rnd() * 6.28, r = rnd() * .5, x = -20.2 + Math.cos(a) * r, z = -16.8 + Math.sin(a) * r; berries.setMatrixAt(i, _m.makeTranslation(x, height(x, z) + .3 + rnd() * .75, z)) } group.add(berries); scatter('bush_a', [{ x: -20.2, z: -16.8, s: 1.1 }])
  const L = { x: 3.4, z: -41.4 }, ly = height(L.x, L.z) + 1.75, lampG = new THREE.Group(); lampG.position.set(L.x, ly + 2.4, L.z); group.add(lampG); prop('lamp', 0, -2.75, 0, 0, .55, { parent: lampG, shadow: false }); cube(.012, 2.4, .012, 0, -1.15, 0, mDark, { parent: lampG, shadow: false })
  const lamp = point(0xffa04e, L.x, ly, L.z, 15)

  // ---------- Estação ----------
  const S = (w, h, d, x, y, z, m = mWall, o = {}) => cube(w, h, d, ST.x + x, ST.y + y, ST.z + z, m, { hit: true, wall: true, ...o }), H = 3, t = .22, no = { hit: false }
  S(13.4, .5, 7.4, 2, -.25, 0, mFloor, no); S(4.4, .5, .3, 0, -.32, 3.8, mFloor, no)
  S(3.9, H, t, -2.55, H / 2, 3.5); S(3.9, H, t, 2.55, H / 2, 3.5); S(1.2, .75, t, 0, H - .375, 3.5, mWall, no)
  S(9, H, t, 0, H / 2, -3.5); S(t, H, 2.5, -4.5, H / 2, -2.25); S(t, H, 2.5, -4.5, H / 2, 2.25); S(t, 1, 2, -4.5, .5, 0); S(t, .8, 2, -4.5, H - .4, 0, mWall, no)
  S(t, H, 3.7, 4.5, H / 2, -1.65); S(t, H, 2.1, 4.5, H / 2, 2.45); S(t, .75, 1.2, 4.5, H - .375, .8, mWall, no)
  S(4, H, t, 6.5, H / 2, -3.5); S(4, H, t, 6.5, H / 2, 2); S(t, H, 2.3, 8.5, H / 2, -2.35); S(t, H, 2, 8.5, H / 2, 1); S(t, .75, 1.2, 8.5, H - .375, -.6, mWall, no)
  S(9.8, .24, 7.8, 0, H + .1, 0, mFloor, no); S(4.6, .2, 6.3, 6.7, H + .06, -.75, mRust, no)
  const door = new THREE.Group(); door.position.set(ST.x + 8.5, ST.y, ST.z - 1.2); group.add(door); cube(.07, 2.25, 1.2, 0, 1.12, .6, mRust, { parent: door, scale: .8 }); const doorBox = [ST.x + 8.35, ST.x + 8.65, ST.z - 1.2, ST.z]; boxes.push(doorBox)
  const entry = new THREE.Group(); entry.position.set(ST.x - .6, ST.y, ST.z + 3.6); entry.rotation.y = -2.1; group.add(entry); cube(1.2, 2.25, .07, .6, 1.12, 0, mRust, { parent: entry, scale: .8 })
  const sp = (n, x, y, z, r, s, o) => prop(n, ST.x + x, ST.y + y, ST.z + z, r, s, o), bx = (x, z, w, d) => boxes.push([ST.x + x - w / 2, ST.x + x + w / 2, ST.z + z - d / 2, ST.z + z + d / 2])
  sp('desk', -1.7, 0, -2.75, 0); bx(-1.7, -2.75, 2, .95); sp('radio', -2.25, .79, -2.9, 0); sp('cassette', -1.05, .79, -2.6, .35, 1.25, { tx: -1.35 }); sp('chair', -1.5, 0, -1.7, 2.7, .82); solid(ST.x - 1.5, ST.z - 1.6, .22)
  const ck = sp('clock', 1.1, 1.85, -3.36, 0, 1.35, { base: false }); sp('bed', -3.85, 0, 2.2, Math.PI); bx(-3.85, 2.2, .95, 2); sp('shelf', 3.4, 0, 3.05, 0, .092); bx(3.4, 3.05, 1, .5); sp('wheelchair', 2.2, 0, 1.6, 2.4); solid(ST.x + 2.2, ST.z + 1.6, .45)
  sp('crate_a', 2.7, 0, -3, 0, 1.1); sp('cassette', 2.7, .33, -2.95, -.2, 1.25, { tx: -1.35 }); bx(2.7, -3, .95, .6); sp('barrel', 5.1, 0, -3, 0); solid(ST.x + 5.1, ST.z - 3, .35); sp('generator', 7.1, 0, -2.5, 0, 1.15); bx(7.1, -2.5, 1, .7); sp('lamp', -.5, .79, -3, 0, .5)
  const hands = [[.11, .011, 0], [.17, .008, .4]].map(([l, w]) => { const g = new THREE.Group(); g.position.set(ST.x + 1.1, ST.y + 1.85, ST.z - 3.315); cube(w, l, .006, 0, l * .42, 0, mDark, { parent: g, shadow: false }); group.add(g); return g }); hands[0].rotation.z = -1.4; hands[1].rotation.z = -4.2
  S(.34, 1.25, 1, 4.2, 1.15, -2.2, std(rust, { color: 0x5d6b62, metalness: .5 }), no); const keys = []; for (let i = 0; i < 7; i++) keys.push(cube(.05, .2, .09, ST.x + 4.02, ST.y + 1.45, ST.z - 2.56 + i * .12, new THREE.MeshStandardMaterial({ color: 0x7d7768, roughness: .4 }), { shadow: false }))
  S(.12, .5, .36, 5.6, 1.5, -3.36, mRust, no); const lever = cube(.05, .26, .05, ST.x + 5.6, ST.y + 1.62, ST.z - 3.24, new THREE.MeshStandardMaterial({ color: 0x9d2a1a, roughness: .4 }))
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.25, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0a0c0d, roughness: .03, transparent: true, opacity: .75 })); pool.scale.set(.85, 1, 1.1); pool.position.set(ST.x + 3.4, ST.y + .012, ST.z - 1.7); group.add(pool)
  sp('sconce', 0, 2.35, -3.3, 0, 1.1); sp('sconce', 6.4, 2.35, -3.3, 0, 1.1); const bulbs = [0, 6.4].map(x => { const m = new THREE.Mesh(new THREE.SphereGeometry(.055, 12, 10), new THREE.MeshBasicMaterial({ color: 0x000000 })); m.position.set(ST.x + x, ST.y + 2.5, ST.z - 3.13); group.add(m); return m })
  const room = point(0xffc27a, ST.x, ST.y + 2.3, ST.z - 1.6, 13), room2 = point(0xffc27a, ST.x + 6.4, ST.y + 2.3, ST.z - 1.6, 9)
  // antena treliçada
  const A = { x: 15, z: -69 }, ay = height(A.x, A.z), rods = [], rod = (a, b, r) => { const v = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, v.length(), 5); g.applyQuaternion(_q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())); g.translate(...a.clone().add(b).multiplyScalar(.5).toArray()); rods.push(g) }
  const leg = (i, y) => { const r = lerp(1.1, .22, y / 20), a = i * 2.094; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r) }
  for (let i = 0; i < 3; i++) { rod(leg(i, 0), leg(i, 20), .04); for (let y = 0; y < 20; y += 1.6) { rod(leg(i, y), leg((i + 1) % 3, y + 1.6), .018); rod(leg(i, y), leg((i + 1) % 3, y), .018) } }
  const tower = new THREE.Mesh(mergeGeometries(rods), mRust); tower.position.set(A.x, ay, A.z); tower.castShadow = true; group.add(tower); solid(A.x, A.z, 1.1)
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0x220000 })); beacon.position.set(A.x, ay + 20.2, A.z); group.add(beacon)

  // ---------- Canal, passarela e a Ponta ----------
  let bx0 = 30; while (height(bx0, -8) > .75) bx0 += .25; let bx1 = 62; while (height(bx1, -8) > .9) bx1 -= .25
  const planks = new THREE.Group(), by = x => lerp(1.05, 1.3, (x - bx0) / (bx1 - bx0)) - Math.sin((x - bx0) / (bx1 - bx0) * Math.PI) * .35; group.add(planks)
  for (let x = bx0; x < bx1; x += .34) { const m = cube(.27, .05, 1.1, x, by(x), -8 + (rnd() - .5) * .08, mWood, { r: (rnd() - .5) * .08, parent: planks }); m.rotation.z = (rnd() - .5) * .06 }
  for (const s of [-.6, .6]) { const c = new THREE.CatmullRomCurve3([0, .25, .5, .75, 1].map(k => { const x = lerp(bx0 - .4, bx1 + .4, k); return new THREE.Vector3(x, by(x) + .95 - Math.sin(k * Math.PI) * .25, -8 + s) })); planks.add(new THREE.Mesh(new THREE.TubeGeometry(c, 40, .022, 6), mWood)) }
  for (let k = 0; k <= 5; k++) for (const s of [-.6, .6]) { const x = lerp(bx0, bx1, k / 5), g = Math.max(height(x, -8 + s), -2.5), top = by(x) + (k % 5 ? .15 : 1), m = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, top - g + .4, 8), mWood); m.position.set(x, (top + g) / 2 - .1, -8 + s); m.rotation.z = (rnd() - .5) * .08; m.castShadow = true; group.add(m) }
  planks.visible = false
  const ponta = point(0xffb066, PONTA.x - 3.2, height(PONTA.x - 3.2, PONTA.z + 1) + .8, PONTA.z + 1, 14), ember = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.4, .9) })); ember.position.copy(ponta.position); group.add(ember)

  Object.assign(spots, {
    fogo: [F.x, F.z, 3], radio: [16.9, 9.6, 2.2], mala: [19.8, 5.2, 2], armadilha: [-22, -16.6, 3.2], cauda: [-19, 20.4, 5.2], lampiao: [L.x, L.z, 2.6], canal: [bx0, -8, 4], antena: [A.x, A.z, 3.2], cova: [-9, -74.4, 3],
    fita: [ST.x - 1.05, ST.z - 2.6, 2], mesa: [ST.x - 2.25, ST.z - 2.9, 2], relogio: [ST.x + 1.1, ST.z - 3.4, 2.2], painel: [ST.x + 4.2, ST.z - 2.2, 1.9], gravador2: [ST.x + 2.7, ST.z - 3, 1.9], cama: [ST.x - 3.85, ST.z + 2.2, 2.1], cadeira: [ST.x + 2.2, ST.z + 1.6, 1.6], chave: [ST.x + 5.6, ST.z - 3.4, 1.9], gerador: [ST.x + 7.1, ST.z - 2.5, 2], porta: [ST.x + 8.5, ST.z - .6, 1.9],
  })
  const torch = prop('torch', .19, -.2, -.36, 0, 1, { base: false, shadow: false, parent: scene.children.find(o => o.isCamera) })
  const V = (x, y, z) => new THREE.Vector3(x, y, z), at3 = (x, y, z) => V(ST.x + x, ST.y + y, ST.z + z)
  visible.addOpening(at3(0, 1.125, 3.5), .62, 1.15, V(0, 0, 1)); visible.addOpening(at3(-4.5, 1.6, 0), 1.02, .62, V(-1, 0, 0)); visible.addOpening(at3(8.5, 1.125, -.6), .62, 1.15, V(1, 0, 0), () => door.rotation.y > .02)
  visible.addThings(group, new Set([door, entry, lampG, sea, flames]))
  const lights = [fire, lamp, ponta, room, room2]
  const state = { fire: .12, power: 0, open: false, bridge: false }, w = {
    spots, solids, boxes, visible, sky, sea, moon, hemi, lights, planks, flames, fire, marks, time, state, wetness, tide: 0, reshadow: true, bounce: 0, bx0, bx1, seaU, group, radio, torch,
    inside,
    floorAt(x, z) { const b = state.bridge && x > bx0 - .3 && x < bx1 + .3 && Math.abs(z + 8) < .55; return b ? by(x) + .03 : w.inside(x, z) || (Math.abs(x) < 2.2 && z > ST.z + 3.4 && z < ST.z + 3.95) ? ST.y : height(x, z) },
    setDoor(o) { state.open = o; setTimeout(() => { w.reshadow = true }, 900); doorBox[0] = o ? 999 : ST.x + 8.35; doorBox[1] = o ? 999 : ST.x + 8.65 },
    setClock(m) { hands[1].rotation.z = -m / 60 * 6.283 },
    pressKey(i) { keys[i].position.x = ST.x + 4.05; setTimeout(() => { keys[i].position.x = ST.x + 4.02 }, 160) },
    setBreaker(off) { lever.position.y = ST.y + (off ? 1.4 : 1.62) },
    update(t, dt, cam, dawn, flash, indoors) {
      time.value = t; sky.position.copy(cam.position); const u = sky.material.uniforms; u.flash.value = flash; u.dawn.value = dawn; refreshEnv(dawn)
      const fl = .82 + .18 * Math.sin(t * 11) * Math.sin(t * 7.3) + .1 * Math.sin(t * 23)
      fire.intensity = state.fire * 46 * fl; flames.material.uniforms.power.value = state.fire; flames.visible = state.fire > .2; embers.material.emissiveIntensity = (.5 + state.fire * 3) * (.8 + .2 * Math.sin(t * 2.1))
      lampG.rotation.set(Math.sin(t * 1.25) * .13, 0, Math.sin(t * .9 + 1) * .16); lamp.position.set(L.x + Math.sin(lampG.rotation.z) * 2.4, ly, L.z - Math.sin(lampG.rotation.x) * 2.4); lamp.intensity = 11 * (.9 + .1 * Math.sin(t * 9))
      ponta.intensity = 5 * fl * (state.ponta ?? 1); ember.visible = (state.ponta ?? 1) > .05; const pw = state.power * (Math.sin(t * 41) * Math.sin(t * 3.1) > .93 ? .55 : 1); room.intensity = 26 * pw + w.bounce * 2.2; room2.intensity = 16 * pw; bulbs.forEach(b => b.material.color.setRGB(7 * pw, 4.4 * pw, 2 * pw)); beacon.material.color.setRGB(state.power && t % 2 < .5 ? 9 : .1, 0, 0)
      moon.intensity = 1.25 + flash * 6 + dawn * 2.4; moon.color.setHex(dawn > .5 ? 0xffc9a0 : 0x8fb0d8); hemi.intensity = .5 + dawn * .75 + flash * .5
      const amb = indoors ? .45 : 1; scene.environmentIntensity += ((1.3 + dawn * .5) * amb - scene.environmentIntensity) * Math.min(1, dt * 3); hemi.intensity *= indoors ? .6 : 1
      door.rotation.y += ((state.open ? 1.9 : 0) - door.rotation.y) * Math.min(1, dt * 4); planks.visible = state.bridge
      tide.value = sea.position.y = w.tide; sea.visible = !indoors && (cam.position.y > 11 || inland(cam.position.x, cam.position.z) < 24)
      // a lua só refaz a sombra quando algo grande muda; nesse quadro, tudo precisa estar presente
      if (w.reshadow) moon.shadow.needsUpdate = true
      visible.update(cam, { indoors, seaY: sea.visible ? w.tide : null, light: w.spot?.intensity > 0 ? w.spot : null, all: w.reshadow })
      w.reshadow = false
    },
  }
  return w
}
