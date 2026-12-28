// Paraquedas redondo de emergência: cúpula de 24 gomos, linhas e as quatro fitas dos ombros.
// A origem é o ponto entre os ombros de quem cai; `open` vai de 0 (charuto de pano) a 1 (cheio).
import * as THREE from 'three'

const G = 24, SKIRT = 5.4, R = 3.3, TIP = [.2, .62, .1]
const GLSL = `uniform float open,time;
  float inflate(float v){return clamp(open*1.5-(1.-v)*.5,0.,1.25);}
  vec3 dome(float a,float v){float o=inflate(v),th=v*1.5708,s=abs(sin(a*${G / 2}.));
    float r=mix(.09+.07*sin(v*9.+time*17.),${R}*pow(max(cos(th),0.),.8)*(1.+.05*s*(1.-v*.6)),o);
    r+=(sin(a*${G}.+time*13.+v*7.)*.03+sin(a*5.-time*6.)*.07)*(1.-v)*(1.2-.6*o);
    float y=mix(4.4*v+sin(v*8.-time*15.)*.05,2.25*sin(th)+.16*s*pow(1.-v,2.),o);
    return vec3(cos(a)*r,${SKIRT}+y,sin(a)*r);}`

export function createChute(low) {
  const g = new THREE.Group(), U = { open: { value: 0 }, time: { value: 0 } }, seg = G * (low ? 4 : 8), rows = low ? 12 : 22, P = [], T = [], I = []
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { P.push(i / seg * Math.PI * 2, j / rows * .985, 0); T.push(i / seg, j / rows) }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; I.push(a, a + 1, b, b, a + 1, b + 1) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => +(i % 3 === 1)), 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); geo.setIndex(I)
  const c = document.createElement('canvas'); c.width = 1536; c.height = 512; const x = c.getContext('2d'), w = c.width / G
  for (let i = 0; i < G; i++) { x.fillStyle = i % 4 < 2 ? '#c9c2ae' : '#b4431f'; x.fillRect(i * w, 0, w + 1, 512); x.fillStyle = '#0002'; x.fillRect(i * w, 0, 3, 512); x.fillStyle = '#fff3'; x.fillRect(i * w + 3, 0, 1.5, 512) }
  for (let j = 1; j < 9; j++) { x.fillStyle = '#0002'; x.fillRect(0, j * 58, c.width, 2) } for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(20,15,10,${Math.random() * .09})`; x.fillRect(Math.random() * c.width, Math.random() * 512, 2 + Math.random() * 5, 1 + Math.random() * 14) }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = 8
  const patch = (m, head, body, normal = '') => { m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL + head).replace('#include <begin_vertex>', body); if (normal) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', normal) }; return m }
  const head = '', body = 'vec3 transformed=dome(position.x,position.y);', cloth = patch(new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: .85, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .035 }), head, body, 'vec3 p0=dome(position.x,position.y);vec3 objectNormal=normalize(cross(dome(position.x,position.y+.01)-p0,dome(position.x+.01,position.y)-p0)+vec3(0.,1e-5,0.));')
  const canopy = new THREE.Mesh(geo, cloth); canopy.frustumCulled = false; canopy.castShadow = true; canopy.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), head, body); g.add(canopy)

  // linhas: cada uma vai de uma fita (em cima do ombro) até a costura do gomo
  const L = [], A = [], N = [], K = [], cyl = new THREE.CylinderGeometry(1, 1, 1, 4, 8, true).translate(0, .5, 0), cp = cyl.attributes.position; let base = 0
  for (let i = 0; i < G; i++) { const a = (i + .5) / G * Math.PI * 2, tip = [Math.cos(a) > 0 ? TIP[0] : -TIP[0], TIP[1], Math.sin(a) > 0 ? TIP[2] : -TIP[2]]
    for (let j = 0; j < cp.count; j++) { L.push(...tip); A.push(a, cp.getY(j)); N.push(cp.getX(j), 0, cp.getZ(j)) } for (const n of cyl.index.array) K.push(n + base); base += cp.count }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); lg.setAttribute('way', new THREE.Float32BufferAttribute(A, 2)); lg.setIndex(K)
  const lines = new THREE.Mesh(lg, patch(new THREE.MeshStandardMaterial({ color: 0xcfc8b4, roughness: .9, emissive: 0x9a9484, emissiveIntensity: .04 }), 'attribute vec2 way;', 'float k=way.y;vec3 transformed=mix(position,dome(way.x,0.),k)+normal*(.0045+.0035*k);transformed.x+=sin(k*3.14)*sin(time*9.+way.x*3.)*.03*(1.3-open);')); lines.frustumCulled = false; g.add(lines)

  // fitas dos ombros até as linhas
  const web = new THREE.MeshStandardMaterial({ color: 0x4d5442, roughness: .95 }), metal = new THREE.MeshStandardMaterial({ color: 0xa9adb0, metalness: 1, roughness: .3 })
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const a = new THREE.Vector3(sx * .15, -.12, sz * .05 - .02), b = new THREE.Vector3(sx * TIP[0], TIP[1], sz * TIP[2]), d = b.clone().sub(a), s = new THREE.Mesh(new THREE.BoxGeometry(.034, d.length(), .005), web); s.position.copy(a).addScaledVector(d, .5); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); s.castShadow = true; const r = new THREE.Mesh(new THREE.TorusGeometry(.02, .004, 8, 20), metal); r.position.copy(b); g.add(s, r) }
  return Object.assign(g, { U, SKIRT, R })
}
