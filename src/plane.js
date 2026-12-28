// A cabine, a queda e o mar, em primeira pessoa. É também a tela inicial de quem joga pela primeira vez.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { V, lerp, ease, swarm, puff } from './cast.js'
import { createChute } from './chute.js'
import * as snd from './sound.js'
import { PLANE } from './story.js'

const Y0 = 1.15, R = 1.98, FLOOR = Math.asin(Y0 / R), ARC = Math.PI + 2 * FLOOR, PITCH = .85, SEAT0 = 1.7, Z0 = -6.45, Z1 = 6.2, WIN = .68, WZ = 1.12, MOON = V(-.84, .13, -.5).normalize()
const clamp = THREE.MathUtils.clamp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k))
const NOISE = `float h(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`
function tex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t }
const grain = (x, w, h, a, n = 9000) => { for (let i = 0; i < n; i++) { x.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${a * Math.random()})` : `rgba(255,255,255,${a * Math.random()})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2) } }

// máscara de oxigênio: copo de silicone com aba grossa, bico, válvula e o elástico solto
const tinted = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }
const maskShape = () => {
  const p = [[0, .004], [.012, .003], [.017, -.002], [.019, -.010], [.031, -.017], [.039, -.030], [.043, -.048], [.0445, -.062], [.050, -.066], [.0515, -.070], [.049, -.0735], [.043, -.072], [.0405, -.062], [.036, -.034], [.027, -.021], [0, -.018]].map(([x, y]) => new THREE.Vector2(x, y))
  const loop = new THREE.CatmullRomCurve3([V(.046, -.062, 0), V(.075, -.095, .02), V(.05, -.17, .045), V(-.01, -.20, .05), V(-.06, -.165, .035), V(-.072, -.095, .012), V(-.046, -.062, 0)])
  return mergeGeometries([tinted(new THREE.LatheGeometry(p, 28), 0xdda520), tinted(new THREE.CylinderGeometry(.0075, .0095, .020, 12).translate(0, .011, 0), 0xe8e4d6), tinted(new THREE.TorusGeometry(.0445, .0022, 6, 28).rotateX(Math.PI / 2).translate(0, -.060, 0), 0xb98412), tinted(new THREE.TubeGeometry(loop, 40, .0019, 5), 0xf0ece0), ...[-1, 1].map(k => tinted(new THREE.SphereGeometry(.0055, 8, 6).translate(k * .046, -.061, 0), 0xe8e4d6))])
}
const sacShape = () => { const g = new THREE.SphereGeometry(1, 18, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * .034 * (1 + .1 * Math.sin(y * 9 + z * 3)) + .048, y * .062 - .012, z * .011 * (1 + .5 * Math.sin(x * 7 + y * 5))) } g.computeVertexNormals(); return g }

export function createPlane({ cast, environment, low, calm }) {
  const scene = new THREE.Scene(); scene.environment = environment; scene.environmentIntensity = .5
  const cabin = new THREE.Group(); scene.add(cabin)
  const std = o => new THREE.MeshStandardMaterial({ roughness: .8, ...o }), add = (g, m, x = 0, y = 0, z = 0, p = cabin) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o }

  // ---------- Fora: céu, lua, nuvens, mar e a ilha ----------
  const U = { att: { value: new THREE.Matrix3() }, time: { value: 0 }, alt: { value: 1 }, moon: { value: MOON }, rush: { value: 0 }, flash: { value: 0 }, isle: { value: new THREE.Vector2(-900, -500) }, hill: { value: 0 } }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform mat3 att;uniform float time,alt,rush,flash,hill;uniform vec3 moon;uniform vec2 isle;varying vec3 v;${NOISE}
      vec4 deck(vec3 d,float H,float seed){float t=H/d.y;if(t<0.)return vec4(0.);vec2 p=d.xz*t;float f=fbm(p*.0011+seed+vec2(time*.012,time*.03));float f2=fbm((p+moon.xz*90.)*.0011+seed+vec2(time*.012,time*.03));float a=smoothstep(.42,.72,f)*exp(-t*.00009);float l=clamp(.45+(f-f2)*4.,0.,1.);return vec4(mix(vec3(.012,.02,.036),vec3(.2,.25,.34),l*l)+flash*vec3(.5,.6,.8)*smoothstep(.5,.8,fbm(p*.0006+7.)),a);}
      void main(){vec3 d=normalize(att*normalize(v));float up=max(d.y,0.);vec3 c=mix(vec3(.03,.045,.075),vec3(.0035,.006,.015),pow(up,.45));
        float m=dot(d,moon);float H=mix(20.,2600.,alt);
        if(d.y>0.){vec3 g=floor(d*190.);float s=fract(sin(dot(g,vec3(12.99,78.23,37.71)))*43758.5);vec3 q=fract(d*190.)-.5;c+=step(.9965,s)*smoothstep(.32,.0,length(q))*vec3(.8,.9,1.)*1.3;
          vec3 e=normalize(cross(moon,vec3(0,1,0))),b=cross(e,moon);vec2 k=vec2(dot(d,e),dot(d,b))/.066;float disk=smoothstep(1.,.95,length(k));float cr=fbm(k*2.3+4.)*.6+fbm(k*6.)*.4;c=mix(c,vec3(1.,.95,.84)*(3.6-3.4*smoothstep(.42,.68,cr)),disk);}
        else{float t=H/max(-d.y,.004);vec2 p=d.xz*t+vec2(time*3.,-time*34.*alt);float w=1./(1.+t*.0012);vec2 r=vec2(n(p*.045+time*.3)+n(p*.17-time*.6)*.6*w-.8,n(p*.045+40.-time*.25)+n(p*.17+9.+time*.5)*.6*w-.8);vec3 N=normalize(vec3(r.x*.34,1.,r.y*.34));
          float s=pow(max(dot(reflect(d,N),moon),0.),46.);c=mix(vec3(.004,.009,.017),vec3(.03,.045,.075),pow(1.+d.y,6.))+vec3(.95,.92,.8)*s*2.1;
          vec2 I=d.xz*t-isle;float R=length(I)*(1.+.35*(fbm(I*.006)-.5))-520.;float land=smoothstep(14.,-14.,R);float foam=exp(-abs(R)/16.)*(.4+.6*n(I*.05+time*.4));c=mix(c,vec3(.006,.012,.009)*(.5+fbm(I*.03)*1.6),land)+vec3(.35,.4,.45)*foam*.5;
          vec2 F=I-vec2(120.,420.);c+=vec3(3.,1.2,.3)*exp(-dot(F,F)/(90.+t*t*.00004));c=mix(c,vec3(.03,.045,.075),1.-exp(-t*.00006));}
        if(hill>.001){float D=length(isle),z=atan(d.z*isle.x-d.x*isle.y,d.x*isle.x+d.z*isle.y),e=d.y/max(length(d.xz),.01)+H/D,q=z*D/430.;float k=max(0.,1.-q*q),top=(k*(.55+.6*fbm(vec2(q*3.+4.,1.)))+.07*sqrt(k)*n(vec2(q*70.,2.)))*170./D;if(e<top&&e>-.09)c=mix(c,vec3(.005,.0095,.009)*(1.+1.6*smoothstep(.6,1.,e/top)*n(vec2(q*50.,e*160.))),hill*smoothstep(0.,.004,top-e)*smoothstep(-.09,.03,e));}
        c+=vec3(.5,.55,.6)*(pow(max(m,0.),220.)*.35+pow(max(m,0.),18.)*.05);
        vec4 a=deck(d,alt>.42?-(alt-.42)*2600.-40.:(.42-alt)*2600.+40.,0.);c=mix(c,a.rgb+vec3(.5,.5,.45)*pow(max(m,0.),24.)*a.a*.5,a.a*.92);
        if(rush>.001){vec2 q=vec2(atan(v.x,-v.z)*3.,normalize(v).y*5.);float f=fbm(q*vec2(1.2,2.5)+vec2(time*3.4,time*.4));c=mix(c,vec3(.10,.13,.18)+flash*.6,smoothstep(.45,.85,f)*rush);}
        c+=flash*vec3(.05,.07,.1);gl_FragColor=vec4(c,1.);}` }))
  sky.frustumCulled = false; sky.renderOrder = -9; scene.add(sky)

  // ---------- Casca, janelas, porta ----------
  const side = new THREE.Group(); cabin.add(side)
  const VW = (FLOOR + .0) / ARC, holes = [VW, 1 - VW], S = 512, SV = 2048
  const alpha = tex(S, SV, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#000'; for (const v of holes) { const a = .35 / WIN * w, b = .47 / (R * ARC) * h; x.beginPath(); x.roundRect(w / 2 - a / 2, (1 - v) * h - b / 2, a, b, 70); x.fill() } }, false)
  const lining = tex(1024, 2048, (x, w, h) => {
    x.fillStyle = '#b5b0a4'; x.fillRect(0, 0, w, h); grain(x, w, h, .05, 26000)
    for (const v of holes) { const y = (1 - v) * h; const g = x.createLinearGradient(0, y - 90, 0, y + 90); g.addColorStop(0, '#0000'); g.addColorStop(.5, '#00000022'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, y - 90, w, 180); for (const dx of [0, w / 2]) { x.fillStyle = '#5b564c'; x.fillRect(dx, y - 170, 3, 330); x.fillStyle = '#ddd6c6'; x.fillRect(dx + 3, y - 170, 2, 330) } }
    for (const [a, b] of [[0, .095], [.905, 1]]) { x.fillStyle = '#4a4e52'; x.fillRect(0, a * h, w, (b - a) * h); grain(x, w, h * 0 + (b - a) * h, .1, 3000) }
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(70,55,35,${Math.random() * .07})`; x.fillRect(Math.random() * w, 0, 2 + Math.random() * 14, h) }
  })
  const hull = tex(512, 512, (x, w, h) => { x.fillStyle = '#c9cac6'; x.fillRect(0, 0, w, h); x.fillStyle = '#a5331d'; x.fillRect(0, h * .3, w, 24); x.fillRect(0, h * .66, w, 24); x.strokeStyle = '#0004'; for (let i = 0; i < 6; i++) { x.strokeRect(0, i * h / 6, w, h / 6) } grain(x, w, h, .12); for (let i = 0; i < 160; i++) { x.fillStyle = '#0003'; x.fillRect((i % 32) * 16, Math.floor(i / 32) * h / 5, 2, 2) } })
  const shell = (z0, z1, v0, v1, r, mat) => { // v: 0 no pé da parede esquerda, 1 no pé da direita
    const nz = Math.ceil((z1 - z0) / .34), nv = Math.max(4, Math.ceil((v1 - v0) * 64)), P = [], N = [], T = [], I = []
    for (let i = 0; i <= nz; i++) for (let j = 0; j <= nv; j++) { const z = lerp(z0, z1, i / nz), v = lerp(v0, v1, j / nv), a = -FLOOR + v * ARC, c = -Math.cos(a), s = Math.sin(a); P.push(c * r, Y0 + s * r, z); N.push(-c, -s, 0); T.push((z - WZ) / WIN + .5, v) }
    for (let i = 0; i < nz; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, b, b + 1, a + 1) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return add(g, mat, 0, 0, 0, side)
  }
  const mIn = std({ map: lining, alphaMap: alpha, alphaTest: .5, side: THREE.DoubleSide, roughness: .62 }), mOut = std({ map: hull, alphaMap: alpha, alphaTest: .5, side: THREE.DoubleSide, roughness: .4, metalness: .3 }), DZ = [-5.75, -4.75], DV = .235
  for (const [r, m] of [[R, mIn], [R + .1, mOut]]) { shell(Z0, DZ[0], 0, 1, r, m); shell(...DZ, DV, 1, r, m); shell(DZ[1], Z1, 0, 1, r, m) }
  const mFrame = std({ color: 0xa8a294, roughness: .5 }), mDark = std({ color: 0x15171a, roughness: .6 }), mMetal = std({ color: 0x8d9298, metalness: .9, roughness: .35 }), mFabric = std({ color: 0x202a36 })
  { // moldura funda de cada janela
    const ring = (a, b, r) => { const s = new THREE.Shape(); const f = (o, a, b, r, cw) => { o.moveTo(-a + r, -b); o.lineTo(a - r, -b); o.absarc(a - r, -b + r, r, -Math.PI / 2, 0); o.lineTo(a, b - r); o.absarc(a - r, b - r, r, 0, Math.PI / 2); o.lineTo(-a + r, b); o.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); o.lineTo(-a, -b + r); o.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5) }; f(s, a, b, r); const h = new THREE.Path(); f(h, a - .032, b - .032, r - .025); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: .135, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 2, curveSegments: 6 }) }
    const zs = []; for (let k = Math.ceil((DZ[1] + .2 - WZ) / WIN); WZ + k * WIN < Z1 - .3; k++) zs.push(WZ + k * WIN); const im = new THREE.InstancedMesh(ring(.205, .268, .11), mFrame, zs.length * 2), d = new THREE.Object3D()
    zs.forEach((z, i) => [-1, 1].forEach((s, j) => { d.position.set(s * (R + .1), Y0, z); d.rotation.set(0, -s * Math.PI / 2, 0); d.updateMatrix(); im.setMatrixAt(i * 2 + j, d.matrix) })); im.receiveShadow = true; cabin.add(im)
    const glass = new THREE.InstancedMesh(new THREE.PlaneGeometry(.38, .5), new THREE.MeshStandardMaterial({ color: 0x90a0b0, transparent: true, opacity: .07, roughness: .1, depthWrite: false }), zs.length); zs.forEach((z, i) => { d.position.set(-R - .05, Y0, z); d.rotation.set(0, Math.PI / 2, 0); d.updateMatrix(); glass.setMatrixAt(i, d.matrix) }); cabin.add(glass)
  }
  const carpet = tex(512, 512, (x, w, h) => { x.fillStyle = '#2a2f3a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { x.fillStyle = ['#39415055', '#1b1f2855', '#6b3a2a55'][i % 3]; x.fillRect(Math.random() * w, Math.random() * h, 8, 3) } grain(x, w, h, .25, 40000) }); carpet.repeat.set(3, 12)
  add(new THREE.BoxGeometry(3.3, .06, Z1 - Z0), std({ map: carpet, roughness: 1 }), 0, -.03, (Z0 + Z1) / 2)
  const wallShape = new THREE.Shape(); wallShape.absarc(0, Y0, R, -FLOOR, Math.PI + FLOOR); const wallTex = tex(512, 512, (x, w, h) => { x.fillStyle = '#8d8a80'; x.fillRect(0, 0, w, h); grain(x, w, h, .1, 20000) }); wallTex.repeat.set(.4, .4)
  add(new THREE.ExtrudeGeometry(wallShape, { depth: .06, bevelEnabled: false }), std({ map: wallTex }), 0, 0, Z0 - .06); add(new THREE.ExtrudeGeometry(wallShape, { depth: .06, bevelEnabled: false }), std({ map: wallTex }), 0, 0, Z1)
  { const c = [V(-1.63, .02, DZ[0]), V(-1.98, 1.1, DZ[0]), V(-1.86, 1.86, DZ[0]), V(-1.86, 1.86, DZ[1]), V(-1.98, 1.1, DZ[1]), V(-1.63, .02, DZ[1])]; add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c, false, 'catmullrom', .12), 80, .045, 10), mMetal); add(new THREE.BoxGeometry(.3, .012, 1), new THREE.MeshStandardMaterial({ map: tex(256, 64, (x, w, h) => { x.fillStyle = '#c79a1a'; x.fillRect(0, 0, w, h); x.fillStyle = '#111'; for (let i = -1; i < 9; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 16, 0); x.lineTo(i * 32 + 32, h); x.lineTo(i * 32 + 16, h); x.fill() } grain(x, w, h, .4) }) }), -1.45, .008, -5.25) }

  // ---------- Bagageiros, teto, luzes ----------
  const bin = new THREE.Shape([[.98, 1.72], [1.08, 1.68], [1.78, 1.74], [1.62, 2.28], [1.18, 2.3], [1.0, 2.12], [.95, 1.9]].map(p => new THREE.Vector2(...p))), mBin = std({ color: 0xaaa598, roughness: .5 }), lids = []
  for (const s of [-1, 1]) for (let z = -4.3; z < Z1 - .2; z += PITCH * 2) {
    const g = new THREE.ExtrudeGeometry(bin, { depth: PITCH * 2 - .025, bevelEnabled: true, bevelSize: .012, bevelThickness: .01, bevelSegments: 2 }); if (s < 0) { g.scale(-1, 1, 1); g.index || g.setIndex([...Array(g.attributes.position.count).keys()].map(i => i - i % 3 + 2 - i % 3)); g.computeVertexNormals() } add(g, mBin, 0, 0, z)
    const lid = new THREE.Group(); lid.position.set(s * .98, 2.12, z + PITCH); cabin.add(lid); add(new THREE.BoxGeometry(.02, .34, PITCH * 2 - .1), std({ color: 0xbcb6a8, roughness: .45 }), -s * .005, -.18, 0, lid); add(new THREE.BoxGeometry(.03, .03, .16), mDark, -s * .02, -.31, 0, lid); lid.s = s; lid.go = (z * 7.13 % 1 + 1) % 1 > .45; lids.push(lid)
  }
  add(new THREE.BoxGeometry(1.8, .04, Z1 - Z0), std({ color: 0x9b968a }), 0, 2.36, (Z0 + Z1) / 2)
  const strip = new THREE.MeshBasicMaterial({ color: 0 }), path = new THREE.MeshBasicMaterial({ color: 0 }), sign = new THREE.MeshBasicMaterial({ map: tex(256, 128, (x, w, h) => { x.fillStyle = '#240503'; x.fillRect(0, 0, w, h); x.fillStyle = '#ff6a4a'; x.font = 'bold 74px Arial'; x.textAlign = 'center'; x.fillText('SAÍDA', w / 2, 90) }) })
  for (const s of [-1, 1]) { const a = add(new THREE.BoxGeometry(.05, .02, Z1 - Z0 - 1.6), strip, s * .8, 2.325, .7); a.castShadow = false; for (let z = -4.4; z < Z1; z += .42) add(new THREE.BoxGeometry(.02, .012, .1), path, s * .43, .006, z).castShadow = false }
  add(new THREE.BoxGeometry(.03, .16, .34), [sign, sign, mDark, mDark, mDark, mDark], -1.2, 2.08, -4.62)

  // ---------- Poltronas, passageiros ----------
  const srcSeat = cast.src.seat.getObjectByName('seat'), rows = []; for (let k = -6; k * PITCH + SEAT0 < Z1 - .6; k++) rows.push(k); const seats = new THREE.InstancedMesh(srcSeat.geometry, srcSeat.material, rows.length * 4), dd = new THREE.Object3D(); srcSeat.updateWorldMatrix(true, false)
  rows.forEach((k, i) => [-1.24, -.72, .72, 1.24].forEach((x, j) => { dd.position.set(x, 0, SEAT0 + k * PITCH); dd.rotation.set(0, Math.PI, 0); dd.updateMatrix(); seats.setMatrixAt(i * 4 + j, dd.matrix.clone().multiply(srcSeat.matrixWorld)) })); seats.castShadow = seats.receiveShadow = true; seats.frustumCulled = false; cabin.add(seats)
  const C = [[0x54452f, 0x9a9a9a], [0x2d3b4c, 0xffffff], [0x5c2a22, 0x888888], [0x3e4a35, 0xffffff]], run = C.map(([coat, pants], i) => { const p = cast.person({ coat, pants, pack: true, long: i === 2, skin: [0xffffff, 0xb08a78, 0xffe4d8, 0xc79b86][i] }); p.visible = false; p.rotation.y = Math.PI; cabin.add(p); return p })
  const COATI = 0x6e2f22, SKINI = 0xd9ae98, ines = cast.person({ coat: COATI, skin: SKINI, long: true, hair: 0xbbaa99, pants: 0x777777 }); cabin.add(ines)
  const her = cast.hand({ skin: SKINI, sleeve: COATI, watch: true }), me = cast.hand({ sleeve: 0x27303a }), meL = cast.hand({ left: true, sleeve: 0x27303a }); scene.add(her, me, meL)
  // o próprio corpo, visto de cima: some da cabeça para cima e dos ombros para fora (as mãos de perto fazem o resto)
  const body = cast.person({ coat: 0x27303a, pants: 0x8a8f96, pack: true }), chute = createChute(low), ring = new THREE.Group(); body.visible = chute.visible = ring.visible = false; scene.add(body, chute, ring); body.traverse(m => { if (m.name === 'mochila') body.pack = m; if (['rosto', 'olhos', 'cabelo', 'maos'].includes(m.name)) m.visible = false })
  const plug = new THREE.Mesh(new THREE.SphereGeometry(.125, 20, 12).scale(1.15, .5, 1), new THREE.MeshStandardMaterial({ color: 0x1b222a, roughness: 1 })); plug.position.set(0, 1.43, 0); body.add(plug) // fecha a gola
  const clasp = [-1, 1].map(s => { const g = new THREE.Group(), w = new THREE.Mesh(new THREE.BoxGeometry(.2, .036, .004), new THREE.MeshStandardMaterial({ color: 0x4d5442, roughness: .95 })), b = new THREE.Mesh(new THREE.BoxGeometry(.034, .046, .013), new THREE.MeshStandardMaterial({ color: 0xa9adb0, metalness: 1, roughness: .32 })); w.position.x = s * .117; b.position.x = s * .017; g.add(w, b); g.visible = false; g.traverse(m => { m.castShadow = true }); scene.add(g); return g })
  { const red = new THREE.MeshStandardMaterial({ color: 0xc22314, roughness: .45, metalness: .2 }); ring.add(new THREE.Mesh(new THREE.TorusGeometry(.036, .0065, 10, 32), red)); ring.traverse(m => { m.castShadow = true }) }
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(.0028, .0028, 1, 6).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: 0xb8bcc0, metalness: 1, roughness: .35 })); cable.visible = false; cable.frustumCulled = false; scene.add(cable)
  const book = new THREE.Group(); { const pg = tex(256, 340, (x, w, h) => { x.fillStyle = '#d9cfb6'; x.fillRect(0, 0, w, h); x.fillStyle = '#4a4336'; for (let y = 34; y < h - 30; y += 13) x.fillRect(24, y, (w - 48) * (y % 5 ? 1 : .6), 3) }); for (const s of [-1, 1]) { const b = add(new THREE.BoxGeometry(.12, .012, .18), [mDark, mDark, std({ map: pg }), std({ color: 0x5b1d17 }), mDark, mDark], s * .06, 0, 0, book); b.rotation.z = -s * .12 } cabin.add(book) }

  // ---------- Máscaras, papéis, malas ----------
  const nm = rows.length * 4, cup = new THREE.InstancedMesh(maskShape(), new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .38, clearcoat: .35, clearcoatRoughness: .4 }), nm), sac = new THREE.InstancedMesh(sacShape(), new THREE.MeshPhysicalMaterial({ color: 0xe9f1f2, transparent: true, opacity: .2, roughness: .3, side: THREE.DoubleSide, depthWrite: false }), nm), cord = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0025, .0025, 1, 4).translate(0, -.5, 0), std({ color: 0xcfc8b4 }), nm); cup.frustumCulled = sac.frustumCulled = cord.frustumCulled = false; sac.instanceMatrix = cup.instanceMatrix; cabin.add(cup, cord, sac)
  const sheet = tex(128, 180, (x, w, h) => { x.fillStyle = '#d8d4c8'; x.fillRect(0, 0, w, h); x.fillStyle = '#555'; for (let y = 20; y < 160; y += 9) x.fillRect(14, y, 60 + Math.random() * 40, 2) })
  const papers = swarm(low ? 20 : 46, new THREE.MeshStandardMaterial({ map: sheet, side: THREE.DoubleSide }), [.15, .21], (i, t, o) => { if (W.panic < .05) return false; const k = (t * (.16 + i % 7 * .02) + i * .371) % 1, z = lerp(5.4, -5.3, k), e = Math.max(0, (k - .86) / .14); o.position.set(Math.sin(i * 7.7 + t * 1.3) * .75 * (1 - e) - e * 2.6, 1.15 + Math.sin(i * 3.1 + t * 2.1) * .75, z); o.rotation.set(t * 3 + i, t * 2.2 + i * 2, t * 1.7); o.scale.setScalar(W.panic) }); papers.castShadow = true; cabin.add(papers)
  const smoke = swarm(low ? 10 : 26, new THREE.MeshBasicMaterial({ map: puff(), color: 0x1b1c1f, transparent: true, depthWrite: false, opacity: .5 }), [1.7, 1.2], (i, t, o, dt, cam) => { if (W.panic < .05) return false; const k = (t * .09 + i * .137) % 1; o.position.set(Math.sin(i * 5.1) * .9, 1.95 + Math.sin(t * .7 + i) * .22, lerp(5.6, -4.8, k)); o.quaternion.copy(cam.quaternion); o.scale.setScalar((.5 + k) * W.panic) }); smoke.renderOrder = 6; cabin.add(smoke)
  const bags = [[.12, -1.3, .5, 0x4c2f1d], [-.18, -3.6, 1.4, 0x23303f], [.2, 2.9, 2, 0x3b3a36]].map(([x, z, r, c]) => { const b = new THREE.Group(); add(new THREE.BoxGeometry(.4, .24, .55, 1, 1, 1), std({ color: c, roughness: .7 }), 0, .12, 0, b); add(new THREE.BoxGeometry(.41, .018, .56), mMetal, 0, .13, 0, b); const h = add(new THREE.TorusGeometry(.06, .012, 8, 16, Math.PI), mDark, .2, .13, 0, b); h.rotation.set(Math.PI / 2, 0, -Math.PI / 2); b.position.set(x, 2.1, z); b.rotation.y = r; b.visible = false; cabin.add(b); return b })

  // ---------- O último paraquedas ----------
  const PK = V(-.2, 1.2, -5.98), rack = add(new THREE.BoxGeometry(1.9, .05, .05), mMetal, .1, 1.62, Z0 + .07), GR = .17, grip = new THREE.Group(); grip.position.copy(PK); cabin.add(grip)
  add(new THREE.PlaneGeometry(1.1, .2), new THREE.MeshStandardMaterial({ map: tex(512, 96, (x, w, h) => { x.fillStyle = '#b63a1f'; x.fillRect(0, 0, w, h); x.fillStyle = '#efe6d0'; x.font = 'bold 52px Arial'; x.textAlign = 'center'; x.fillText('PARAQUEDAS  ×5', w / 2, 66); grain(x, w, h, .3) }) }), .1, 1.86, Z0 + .012)
  for (let i = 0; i < 5; i++) { const x = -.62 + i * .36; const h = add(new THREE.TorusGeometry(.035, .008, 8, 14, Math.PI * 1.4), mMetal, x, 1.57, Z0 + .11); h.rotation.set(0, Math.PI / 2, 2.6); if (Math.abs(x - PK.x) > .1) { const s = add(new THREE.BoxGeometry(.03, .34, .004), std({ color: 0x3c4427 }), x, 1.38, Z0 + .12); s.swing = i; (bags.straps ??= []).push(s) } }
  { let g; cast.src.person.traverse(m => { if (m.name === 'mochila') g = m }); const p = new THREE.Mesh(g.geometry, g.material); p.castShadow = p.receiveShadow = true; g.geometry.computeBoundingBox(); const bc = g.geometry.boundingBox.getCenter(V()); p.rotation.y = Math.PI; p.position.set(bc.x, -1.42, bc.z - .02); grip.add(p) // alças viradas para a parede
    const w = tex(64, 64, (x) => { x.fillStyle = '#59633a'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#0003'; for (let i = 0; i < 64; i += 4) { x.fillRect(i, 0, 2, 64) } x.fillStyle = '#cfa93a'; x.fillRect(0, 8, 64, 3); x.fillRect(0, 53, 64, 3); grain(x, 64, 64, .3, 900) }); w.repeat.set(14, 1)
    const pts = []; for (let i = 0; i <= 24; i++) { const a = -1.75 + i / 24 * 3.5; pts.push(V(Math.sin(a) * GR, .02 - Math.max(0, Math.abs(a) - 1.3) * .14, Math.cos(a) * GR)) } const curve = new THREE.CatmullRomCurve3(pts), sg = new THREE.TubeGeometry(curve, 60, .021, 8), P = sg.attributes.position; const c = V(), f = 9; for (let i = 0; i <= 60; i++) { curve.getPointAt(i / 60, c); for (let j = 0; j < f; j++) { const k = i * f + j; P.setXYZ(k, c.x + (P.getX(k) - c.x) * .22, P.getY(k), c.z + (P.getZ(k) - c.z) * .22) } } sg.computeVertexNormals(); const st = new THREE.Mesh(sg, std({ map: w })); st.castShadow = st.receiveShadow = true; grip.add(st) }
  const onStrap = (hand, a, off = 0, tilt = -.42) => { // a mão chega de fora do arco, na direção do raio
    hand.rotation.set(tilt, a, 0, 'YXZ'); const w = V(0, -.03, -.086).applyEuler(hand.rotation), p = grip.localToWorld(V(Math.sin(a) * GR, .02, Math.cos(a) * GR)); hand.position.copy(p).sub(w).add(V(Math.sin(a) * off, off * .55, Math.cos(a) * off)) }

  // ---------- Asa, motor, fogo ----------
  const wing = new THREE.Group(); cabin.add(wing)
  { const g = new THREE.BoxGeometry(12, 1, 1, 24, 2, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = .5 - p.getX(i) / 12, zz = p.getZ(i) + .5, th = Math.sin(Math.pow(zz, .55) * Math.PI) * .2 * (1 - k * .6) + .008; p.setXYZ(i, -1.9 - k * 12, .28 + k * .75 + p.getY(i) * th * 2, -3.6 + k * 1.3 + zz * lerp(2.5, 1.1, k)) } g.computeVertexNormals(); add(g, std({ map: hull, color: 0xb0b0b0, metalness: .3, roughness: .55 }), 0, 0, 0, wing)
    const n = new THREE.Mesh(new THREE.LatheGeometry([[0, -1.5], [.16, -1.45], [.3, -1.2], [.42, -.6], [.44, .4], [.34, 1.3], [.2, 1.9], [0, 2]].map(a => new THREE.Vector2(a[0] + .001, a[1])), 28).rotateX(Math.PI / 2), std({ color: 0x9a9b98, metalness: .3, roughness: .6 })); n.position.set(-4.9, .58, -2.6); wing.add(n); wing.nac = n }
  const prop = new THREE.Group(); prop.position.set(-4.9, .58, -4.0); wing.add(prop); for (let i = 0; i < 4; i++) { const b = add(new THREE.BoxGeometry(.13, 1.35, .03).translate(0, .75, 0), mDark, 0, 0, 0, prop); b.rotation.z = i * Math.PI / 2 }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.42, 40), new THREE.MeshBasicMaterial({ color: 0x9fb0c4, transparent: true, opacity: .05, side: THREE.DoubleSide, depthWrite: false })); disc.position.copy(prop.position); wing.add(disc)
  const flameU = { time: { value: 0 }, power: { value: 0 } }, flame = new THREE.Group(); flame.position.set(-4.9, .72, -2.4); wing.add(flame)
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.3).translate(4.1, .1, 0).rotateY(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...flameU, k: { value: i } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float time,power,k;varying vec2 u;${NOISE} void main(){float x=u.x,y=(u.y-.5)*2.;float f=fbm(vec2(x*5.-time*9.,y*2.2+k*9.))*.7+fbm(vec2(x*13.-time*17.,y*5.+k*5.))*.45;float w=.16+x*.5;float a=smoothstep(w,w*.15,abs(y-(f-.55)*.7*x))*smoothstep(0.,.03,x)*pow(1.-x,1.25);a*=smoothstep(.34,.72,f+(1.-x)*.35);vec3 c=mix(vec3(1.4,.22,.03),vec3(5.,2.6,.8),a*(1.-x));gl_FragColor=vec4(c*a*power*1.5,1.);}` })); m.rotation.z = i * Math.PI / 4; flame.add(m) }

  // ---------- Luzes ----------
  const moonL = new THREE.SpotLight(0xa9c2ee, 0, 0, .42, .3, 0); moonL.castShadow = true; moonL.shadow.mapSize.setScalar(low ? 1024 : 2048); moonL.shadow.camera.near = 8; moonL.shadow.camera.far = 34; moonL.shadow.bias = -.0006; moonL.shadow.normalBias = .02; moonL.shadow.radius = 2.5; scene.add(moonL, moonL.target)
  const fireL = new THREE.PointLight(0xff7a2a, 0, 14, 1.6), readL = new THREE.PointLight(0xffc98a, 0, 3.4, 1.8), topL = new THREE.PointLight(0xdfe6ee, 0, 9, 1.5), redL = new THREE.PointLight(0xff3a22, 0, 6.5, 1.7), hemi = new THREE.HemisphereLight(0x7f96b8, 0x14110e, .16); scene.add(fireL, readL, topL, redL, hemi)
  fireL.position.set(-3.1, 1.2, -.6); readL.position.set(.86, 1.66, 1.35); topL.position.set(0, 2.1, .6); redL.position.set(-.75, 2.02, -4.95)

  // ---------- Debaixo d'água ----------
  const sea = new THREE.Group(); sea.visible = false; scene.add(sea); const surfU = { time: { value: 0 } }
  const surf = new THREE.Mesh(new THREE.CircleGeometry(26, 48).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ uniforms: surfU, side: THREE.DoubleSide, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float time;varying vec3 p;${NOISE} void main(){vec2 q=p.xz;float a=fbm(q*.55+time*.35),b=fbm(q*.9-time*.28+a*1.8);float w=pow(1.-abs(b*2.-1.),7.);float m=exp(-dot(q-vec2(-1.5,-2.),q-vec2(-1.5,-2.))*.035);gl_FragColor=vec4(vec3(.01,.045,.06)+vec3(.3,.8,.95)*w*m*1.5+vec3(.05,.2,.24)*m*.5,1.);}` })); sea.add(surf)
  const bubbles = swarm(low ? 40 : 110, new THREE.MeshBasicMaterial({ map: tex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 14, 32, 32, 30); g.addColorStop(0, '#9fd8e000'); g.addColorStop(.75, '#b9ecf2aa'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); x.fillStyle = '#fff'; x.fillRect(22, 18, 5, 5) }), transparent: true, depthWrite: false, color: 0x88b8c0 }), [1, 1], (i, t, o, dt, cam) => { const a = i * 2.4, r = .25 + (i * .137 % 1) * 1.7, k = (t * (.22 + i % 9 * .03) + i * .219) % 1; o.position.set(cam.position.x + Math.cos(a + t * .6) * r, cam.position.y - 1.6 + k * 4, cam.position.z + Math.sin(a) * r); o.quaternion.copy(cam.quaternion); o.scale.setScalar((.008 + (i * .73 % 1) ** 3 * .05) * W.bub) }); sea.add(bubbles)

  // ---------- Estado e quadro ----------
  const W = { roll: .02, pitch: 0, yaw: 0, alt: 1, rush: .1, fire: 0, power: 1, panic: 0, mask: 0, shake: 0, wet: 0, bub: 1, tear: 0, flash: 0, bolt: 0, fall: 0 }, A = {} // A: animações em curso
  const cam = { pos: V(-1.12, 1.17, 1.62), yaw: .62, pitch: .03, roll: 0, fov: 0 }, look = { x: 0, y: 0 }, m4 = new THREE.Matrix4(), eul = new THREE.Euler(), inv = new THREE.Matrix3(), tmp = V()
  const film = { scene, lights: [fireL, readL, topL, redL], fog: new THREE.Color(.01, .014, .02), fogD: .0022, exposure: 4.2, ring: 0, cold: 0, beam: null, sound: {}, W, cam }
  let clock = 0
  const tween = (o, k, to, s, f = ease) => { const from = o[k], id = k + (o === cam ? 'c' : o === cam.pos ? 'p' : ''); A[id] = { a: 0, s, on: x => { o[k] = lerp(from, to, f(x)) } } }
  const to = (p, yaw, pitch, s) => { tween(cam.pos, 'x', p.x, s); tween(cam.pos, 'y', p.y, s); tween(cam.pos, 'z', p.z, s); tween(cam, 'yaw', yaw, s); tween(cam, 'pitch', pitch, s) }
  const actors = new Set(), act = f => { let k = 0; const a = dt => { k += dt; if (f(k, dt) === false) actors.delete(a) }; actors.add(a); return () => actors.delete(a) }

  film.update = (t, dt, camera, mouse) => {
    clock += dt; for (const k in A) { const a = A[k]; a.a = Math.min(1, a.a + dt / a.s); a.on(a.a); if (a.a === 1) delete A[k] }
    for (const a of [...actors]) a(dt)
    look.x = clamp(look.x - mouse[0] * .0018, -.75, .75); look.y = clamp(look.y - mouse[1] * .0018, -.5, .5); if (film.hold) { look.x = damp(look.x, 0, 2, dt); look.y = damp(look.y, 0, 2, dt) }
    // atitude do avião: gira o mundo lá fora, não a cabine
    const sway = calm ? 0 : 1; m4.makeRotationFromEuler(eul.set(W.pitch + Math.sin(t * .9) * .01, W.yaw, W.roll + Math.sin(t * .63) * .012 * sway, 'YXZ')); U.att.value.setFromMatrix4(m4); inv.copy(U.att.value).transpose()
    U.time.value = surfU.time.value = flameU.time.value = t; U.alt.value = W.alt; U.rush.value = W.rush
    if (W.panic > .3 && (W.bolt -= dt) < 0) { W.bolt = 2.4 + Math.random() * 4; W.flash = calm ? .3 : 1; snd.thunder(.3 + Math.random() * .5) } W.flash *= Math.exp(-dt * 5); const fl = W.flash * (W.flash > .3 && !calm ? .6 + .4 * Math.sin(t * 55) : 1); U.flash.value = fl; film.flash = fl * .15
    tmp.copy(MOON).applyMatrix3(inv); const m = W.wet ? V(-.25, 1, -.2).normalize() : tmp; moonL.position.copy(m).multiplyScalar(20).add(camera.position); moonL.target.position.copy(camera.position).add(V(0, -.1, W.wet ? -.4 : -1.4)); moonL.intensity = W.wet ? 1.6 + Math.sin(t * 2.3) * .5 * Math.sin(t * 1.1) : 3.4 * clamp(tmp.y * 4 + 1.4, 0, 1) + fl * 9
    const flick = W.power > .98 ? 1 : W.power * (Math.sin(t * 37) * Math.sin(t * 5.3) > .2 ? 1 : .05); strip.color.setRGB(1.5 * flick, 1.45 * flick, 1.3 * flick).multiplyScalar(W.panic ? 1 : .22); topL.intensity = flick * (W.panic ? 3 : .7); path.color.setRGB(.5, 1.6, .7).multiplyScalar(W.panic > .1 ? 1.6 : .12)
    const rack = W.panic > .3; readL.position.set(rack ? .25 : .86, rack ? 1.98 : 1.66, rack ? -5.25 : 1.35); readL.color.setHex(rack ? 0xe8f2ff : 0xffc98a); readL.intensity = W.tear || W.wet ? 0 : rack ? 3.4 * (Math.sin(t * 31) * Math.sin(t * 4.1) > .62 ? .25 : 1) : 3.2; redL.intensity = W.panic * (W.tear ? 0 : 1.7) * (.55 + .45 * Math.sin(t * 6)); fireL.intensity = W.fire * (13 + 5 * Math.sin(t * 19) + 4 * Math.sin(t * 31)) * (W.tear || W.wet ? 0 : 1); flameU.power.value = W.fire; hemi.intensity = W.wet ? .5 : .14 + W.fall * .25 + fl * .8
    prop.rotation.z += dt * (W.fire > .5 ? 1.2 : 34); disc.visible = W.fire < .5
    // máscaras caem e pendem para onde a gravidade manda
    const g = tmp.set(0, -1, 0).applyMatrix3(inv); let i = 0; for (const k of rows) for (const x of [-1.24, -.8, .8, 1.24]) { const d = ease(W.mask * 1.6 - (Math.abs(k * 3.7 + x) % 1) * .6), len = .55 * d, bounce = Math.sin(t * 5 + i * 1.7) * .14 * W.panic; dd.position.set(x, 1.72, SEAT0 + k * PITCH - .25); dd.quaternion.setFromUnitVectors(V(0, -1, 0), V(g.x * .75 + bounce, -1, g.z * .4 + bounce * .6).normalize()); dd.scale.set(1, len + .001, 1); dd.updateMatrix(); cord.setMatrixAt(i, dd.matrix); const e = V(0, -len, 0).applyQuaternion(dd.quaternion).add(dd.position); dd.position.copy(e); dd.scale.setScalar(d > .02 ? 1 : 0); dd.updateMatrix(); cup.setMatrixAt(i++, dd.matrix) } dd.scale.setScalar(1); cup.instanceMatrix.needsUpdate = cord.instanceMatrix.needsUpdate = true
    lids.forEach((l, n) => { const o = l.go ? ease(W.mask * 2 - n * .07) : 0; l.rotation.z = l.s * o * (1.9 + Math.sin(t * 6 + n) * .07 * W.panic) }); bags.straps.forEach((s, n) => { s.rotation.z = Math.sin(t * 7 + n * 2) * .5 * W.panic })
    papers.tick(t, dt, camera); smoke.tick(t, dt, camera)
    if (sea.visible) { surf.position.set(camera.position.x, film.top, camera.position.z); bubbles.tick(t, dt, camera) }
    // câmera
    const s = (calm ? .15 : 1) * W.shake, n = (a, b) => Math.sin(t * a) * Math.sin(t * b + a); camera.position.set(cam.pos.x + n(23, 7) * .02 * s, cam.pos.y + n(29, 11) * .024 * s + Math.sin(t * 1.25) * .004, cam.pos.z + n(19, 13) * .014 * s); camera.rotation.set(cam.pitch + look.y + n(17, 9) * .014 * s, cam.yaw + look.x + n(13, 21) * .012 * s, cam.roll + n(11, 5) * .022 * s)
    her.update(dt, t, W.panic * .5); me.update(dt, t, W.panic * .5); meL.update(dt, t, W.panic * .4); film.after?.(dt, t, camera)
    camera.updateMatrixWorld()
    film.sound = { jet: W.wet || W.tear ? 0 : W.fire > .5 ? .35 : .4, rush: W.wet ? 0 : W.panic * .5 + W.fall * .9, fire: W.fire, under: W.wet, sea: W.wet ? 30 : 90, ring: film.ring }
  }

  /** Antes de tudo: noite calma, lua cheia. É o fundo da tela inicial. */
  const calmSeat = () => {
    clasp.forEach(g => { g.visible = false })
    actors.clear(); for (const k in A) delete A[k]; Object.assign(W, { roll: .02, pitch: 0, yaw: 0, alt: 1, rush: .1, fire: 0, power: 1, panic: 0, mask: 0, shake: .05, wet: 0, tear: 0, fall: 0, flash: 0 }); Object.assign(film, { fogD: .0022, ring: 0, exposure: 4.2, beam: null, after: null, hold: false }); film.fog.setRGB(.01, .014, .02)
    cam.pos.set(-1.1, 1.18, 1.72); cam.yaw = .55; cam.pitch = .0; cam.roll = 0; look.x = look.y = 0; cabin.visible = sky.visible = true; sea.visible = false; cabin.position.set(0, 0, 0); cabin.rotation.set(0, 0, 0); grip.position.copy(PK); grip.rotation.set(0, 0, 0); if (grip.parent !== cabin) cabin.add(grip)
    run.forEach(p => { p.visible = false }); bags.forEach(b => { b.visible = false; b.position.y = 2.1 }); me.visible = meL.visible = body.visible = chute.visible = ring.visible = cable.visible = false; her.visible = book.visible = ines.visible = true; [her, me, meL].forEach(h => h.scale.setScalar(1))
    // Inês na 23C, do outro lado do corredor, lendo
    chute.scale.setScalar(1); chute.children.forEach(o => { o.visible = true }); cabin.add(ines); ines.rotation.set(0, 0, 0); ines.bones.ual.b.scale.setScalar(1); ines.position.set(.72, 0, SEAT0 + .06); ines.rotation.y = Math.PI; ines.bones.uar.b.scale.setScalar(.001); book.position.set(.7, .83, SEAT0 - .42); book.rotation.set(.55, 0, 0); her.to('frouxa', 9)
    act((k, dt) => { ines.sit(clock); ines.set('neck', .42, 0, 0); ines.set('spine', -.1); ines.set('ual', -.75, .12); ines.set('fal', -1.15, -.5); her.position.set(.86, .87, SEAT0 - .28); const turn = Math.max(0, Math.sin(k * .42 - .8)) ** 14; her.rotation.set(.12 + turn * .25, .35, .25 - turn * .5) })
  }
  film.attract = () => { calmSeat(); act(k => { const s = ease((Math.sin(k * .16 - 1.35) + 1) / 2); cam.yaw = lerp(.86, -.6, s); cam.pitch = lerp(.02, -.1, s); cam.pos.set(lerp(-1.3, -1.1, s), lerp(1.2, 1.26, s), 1.66 + Math.sin(k * .11) * .03) }) }

  film.play = async ({ say, hold, prompt, choose, move, fade }) => {
    film.stopAttract?.(); actors.clear(); const y = cam.yaw, p = cam.pitch; calmSeat(); cam.yaw = y; cam.pitch = p
    snd.ding(); to(V(-1.3, 1.2, 1.66), .86, .02, 2.6); await hold(.9); say(PLANE.captain); await hold(4.6)
    // ---- o motor
    snd.boom(1.2); W.flash = calm ? .3 : 1.6; W.shake = 3.4; tween(W, 'fire', 1, .25); W.power = .55; tween(film, 'exposure', 2.5, .8); tween(W, 'shake', 1.1, 2.2); tween(W, 'panic', 1, 1.6); W.bolt = 5; await hold(1.1)
    W.power = .28; tween(W, 'mask', 1, 1.1); snd.creak(); tween(W, 'roll', .62, 3.4); tween(W, 'pitch', -.2, 4); tween(W, 'rush', .55, 3); tween(cam, 'roll', .1, 3); snd.alarm(); const al = setInterval(snd.alarm, 1100); film.stop = () => clearInterval(al)
    bags.forEach((b, i) => { b.visible = true; const x = b.position.x; act(k => { const f = Math.max(0, k - .5 - i * .35); b.position.y = Math.max(0, 2.1 - f * f * 4.9); b.position.x = x + Math.min(f, .8) * .2; b.rotation.z = Math.max(0, .9 - f) * 1.4; if (b.position.y === 0) { snd.step('wood'); return false } }) })
    await hold(2.5)
    // ---- quatro pessoas correm
    tween(film, 'exposure', 4.6, 1.6); to(V(-1.0, 1.24, 1.66), -.72, .0, 1.1); say(PLANE.lines[0])
    ines.visible = her.visible = book.visible = false
    const Z = [4.6, 5.5, 6.0, 6.9]; run.forEach((r, i) => { r.visible = true; r.position.set(0, 0, Z[i]); let ph = i * 1.4; act((k, dt) => { const v = 2.9 + i * .12; ph += v * dt * 2.7; const z = r.position.z; if (z > -4.7) { r.position.z -= v * dt; r.position.x = Math.sin(ph * .5) * .07 + (Math.abs(z + 1.3) < .6 ? -.12 : 0); r.rotation.y = damp(r.rotation.y, z < -4.1 ? Math.PI + .9 : Math.PI, 7, dt); r.walk(ph, 1); if (Math.floor(ph / Math.PI) !== Math.floor((ph - v * dt * 2.7) / Math.PI) && Math.abs(z - 1.6) < 3) snd.step('floor') } else { r.position.x -= 3.6 * dt; r.position.z = Math.max(-5.25, z - 1.6 * dt); r.rotation.y = damp(r.rotation.y, Math.PI * 1.5, 9, dt); if (r.position.x < -1.5) { r.out = (r.out ?? 0) + dt; r.position.y -= r.out * 9 * dt; r.position.z += r.out * 16 * dt; r.rotation.x += dt * 1.4 } r.set('uar', -.6, 1.5); r.set('ual', -.6, -1.5); r.set('thl', -.9); r.set('shl', 1); if (r.position.x < -9) { r.visible = false; r.out = 0; r.rotation.x = 0; r.position.y = 0; return false } } }) })
    await hold(2.2)
    await prompt(PLANE.belt, 4.5); snd.click(); snd.cloth(.3)
    // ---- corredor
    cam.path = 0; to(V(-.35, 1.45, 1.35), -.35, -.06, .9); await hold(.8); to(V(0, 1.56, .95), 0, -.07, .7); await hold(.65); meL.visible = true; meL.to('plana', 9)
    let step = 0, done; const arrive = new Promise(r => { done = r }); film.hold = true
    const walk = act((k, dt) => { const go = move() ? 2.3 : 1.15; const z0 = cam.pos.z; cam.pos.z = Math.max(-4.55, z0 - go * dt); step += go * dt; cam.pos.y = 1.56 + Math.abs(Math.sin(step * 4.2)) * .035; cam.pos.x = Math.sin(step * 2.1) * .09 + .05; cam.roll = .1 + Math.sin(step * 2.1) * .03; if (Math.floor(step * 1.34) !== Math.floor((step - go * dt) * 1.34)) snd.step('floor')
      const row = Math.round((cam.pos.z - .52 - SEAT0) / PITCH), hz = SEAT0 + row * PITCH + .1, near = 1 - Math.abs((cam.pos.z - .52 - hz) / (PITCH / 2)); meL.position.lerp(V(-.47, 1.215 + (1 - Math.max(0, near)) * .1, hz + .1), 1 - Math.exp(-dt * 13)); meL.rotation.set(-.25, -.75, .1, 'YXZ'); if (cam.pos.z <= -4.55) { done(); return false } })
    meL.position.set(-.45, 1.1, .7); await Promise.race([arrive, hold(6.5)]); walk(); if (cam.pos.z > -4.55) cam.pos.z = -4.55
    // ---- a porta, a última mochila, a mão dela
    meL.visible = false; say(PLANE.lines[1]); to(V(-.34, 1.52, -5.0), .75, -.2, 1.5); await hold(2.0); to(V(-.27, 1.6, -5.42), .02, -.62, 1.4); await hold(.9)
    me.visible = true; me.to('aberta', 12); let reach = 0, hers = 0, pull = 0, open = 0, away = 0; const sh = film.hands = {}
    ines.visible = true; ines.position.set(.74, 0, -5.52); ines.rotation.y = -2.1
    act((k, dt) => { ines.still(clock); ines.set('spine', .2); ines.set('neck', .3, 0, .2); reach = Math.min(1, k / .55); if (sh.her) hers = Math.min(1, hers + dt / .5); pull = sh.pull ?? 0; open = damp(open, sh.open ?? 0, 9, dt); away = damp(away, sh.away ?? 0, 5, dt)
      grip.position.set(PK.x + Math.sin(clock * 21) * .004 * (hers + pull), PK.y + pull * .09 + Math.sin(clock * 8) * .006, PK.z + pull * .14); grip.rotation.set(pull * .22, 0, Math.sin(clock * 5) * .05 - (hers * .06)); grip.updateMatrixWorld(true); cabin.updateMatrixWorld()
      onStrap(me, -.3, (1 - ease(reach)) * .4 + open * .13); onStrap(her, .86, (1 - ease(hers)) * .45 + away * .3); if (reach === 1 && !sh.open) me.to('alca', 11); if (hers > .9 && !away && !sh.let) her.to('alca', 11) })
    await hold(.75); snd.cloth(.35); await hold(.5); her.visible = true; her.to('aberta', 14); sh.her = 1; await hold(.55); snd.cloth(.35); snd.heart(); say(PLANE.lines[2]); await hold(1.3)
    const beat = setInterval(snd.heart, 900), i = await choose([PLANE.take, PLANE.give], 10, (which, k) => { if (which === 0) { sh.pull = k * .6; sh.open = 0; me.to('alca', 14) } else if (which === 1) { sh.pull = 0; sh.open = k * .5; me.mix('alca', 'aberta', k) } else { sh.pull = sh.open = 0 } }); clearInterval(beat)
    if (i === 0) { sh.let = 1; her.to('aberta', 5); await hold(.35); sh.away = 1; snd.cloth(.4); say(PLANE.after.take); await hold(.8); const q = { k: .6 }; act((k, dt) => { q.k = Math.min(1.7, q.k + dt * 1.6); sh.pull = q.k; return q.k < 1.7 }); await hold(2.4) }
    else { sh.open = 1; me.to('aberta', 7); snd.cloth(.25); say(PLANE.after.give); to(V(-.27, 1.62, -5.3), -.5, -.28, 1.6); await hold(3) }
    // ---- a cauda se solta
    clearInterval(al); film.stop = null; snd.boom(1.6); snd.creak(); W.flash = calm ? .4 : 2.2; W.shake = 5; tween(W, 'shake', 1.2, 2.5); tween(W, 'tear', 1, .1); her.visible = ines.visible = false; run.forEach(r => { r.visible = false }); actors.clear()
    const keep = i === 0; film.hold = false; meL.visible = me.visible = true; me.to(keep ? 'alca' : 'tensa', 8); meL.to('tensa', 8)
    if (keep) { scene.add(grip); snd.cloth(.5) } else grip.visible = false
    tween(W, 'fall', 1, 1); tween(W, 'alt', .24, 13, k => k * k * .3 + k * .7); W.rush = .9; tween(W, 'rush', .3, 6); const r0 = W.roll, p0 = W.pitch, yaw0 = cam.yaw, pi0 = cam.pitch
    const D = { snug: 0, wear: 0, buckle: 0, reach: 0, yank: 0, on: 0, lean: -.55, dive: -.95, chin: 0, hold: 0, sway: 0, catch: 0, legs: 1 }, d = (k, to, s, f) => tween(D, k, to, s, f)
    act((k, dt) => { cabin.position.set(k * k * .9 + k * 1.2, k * k * 1.5 + k * 2.2, -k * k * 1.8 - k * 3.4); cabin.rotation.set(k * .5, k * .22, -k * .75); cabin.visible = k < 9
      const s = 1 - Math.exp(-k * .6), calmer = calm ? .2 : 1, sw = D.sway * calmer; W.roll = lerp(r0, 0, s) + Math.sin(k * 1.15) * Math.exp(-k * .34) * calmer; W.pitch = lerp(p0, D.dive, s) + Math.sin(k * .8) * .3 * Math.exp(-k * .16) * calmer * (1 - D.on); W.yaw = yawW += dt * (calm ? .02 : .16) * (1 - D.on * .82); cam.yaw = lerp(yaw0, 0, s); cam.pitch = lerp(pi0, -.12, s) + D.chin; cam.roll = lerp(.1, 0, s) + Math.sin(k * 1.55) * .11 * sw })
    let yawW = W.yaw; let flap; film.stop = () => { clearInterval(flap); clearInterval(gust) }; const gust = setInterval(() => snd.cloth(.1 + W.fall * .12), 300)
    // o corpo gira em torno da cabeça; tudo o que está preso nele usa este referencial
    const B = new THREE.Quaternion(), C = new THREE.Quaternion(), goal = V(), gq = new THREE.Quaternion(), dir = V()
    const put = (o, f, x, y, z, rx, ry, rz, rate, dt, cam3, k = 1) => { goal.set(x, y, z).applyQuaternion(f); gq.setFromEuler(eul.set(rx, ry, rz, 'YXZ')).premultiply(f); o.rel ??= goal.clone(); o.rot ??= gq.clone(); const s = 1 - Math.exp(-dt * rate); o.rel.lerp(goal, s); o.rot.slerp(gq, s); o.position.copy(cam3.position).add(o.rel); o.quaternion.copy(o.rot) }
    me.rel = me.rot = meL.rel = meL.rot = her.rel = her.rot = null
    film.after = (dt, t, camera) => {
      C.copy(camera.quaternion); const sw = D.sway * (calm ? .2 : 1); B.setFromEuler(eul.set(D.lean - W.pitch + Math.sin(t * 1.1) * .05 * sw, Math.sin(t * .5) * .06, Math.sin(t * 1.55) * .1 * sw, 'YXZ')); chute.U.time.value = t; chute.U.open.value = D.on
      const wob = (a, s) => Math.sin(t * a + s) * (1 - D.on * .8)
      // corpo
      body.visible = W.fall > .5; body.quaternion.copy(B).multiply(qq.setFromEuler(eul.set(0, Math.PI, 0, 'YXZ'))); body.position.copy(camera.position).add(goal.set(0, -1.63, .06).applyQuaternion(B)); body.still(t); body.set('neck', -.2); for (const [k, m] of [['l', 1], ['r', -1]]) { body.bones['ua' + k].b.scale.setScalar(.001); const f = 1 - D.on; body.set('th' + k, -.25 * f - D.legs * .12 + Math.sin(t * (2.1 + f * 4) + m) * (.05 + f * .06), 0, m * .16 * f); body.set('sh' + k, .5 * f + .25 + Math.sin(t * 1.7 + m) * .05); body.set('ft' + k, .5) }
      body.pack.visible = D.wear > .8
      // mãos soltas no vento
      const free = (h, s) => put(h, C, s * .27 + wob(5.1, s) * .035, -.12 + wob(6.3, s * 2) * .045, -.42, .5 + wob(7, s) * .16, s * -.28, s * -.38 + wob(5.7, s) * .2, 9, dt, camera)
      if (keep) {
        const w = D.wear
        if (w < 1) { // a mochila passa por cima do ombro direito, e a outra mão procura a segunda alça
          const a = w * 2.5, x = lerp(.1, .3, ease(w * 1.4)) - ease(w * 2 - 1) * .3, y = -.17 + Math.sin(Math.min(1, w * 1.25) * Math.PI) * .34 - ease(w * 2 - 1) * .22, z = -.42 + ease(w * 1.25) * .72
          put(me, w ? B : C, x + wob(5, 0) * .02, y + wob(6, 0) * .03, Math.min(z, -.16), .1 + a * .5, .3 + a * .3, .1, 10, dt, camera); if (w > .35) put(meL, B, -.17, -.14 - ease(w * 2 - 1) * .1, -.24, .5, -1.1, -.7, 8, dt, camera); else free(meL, -1)
          grip.visible = w < .8; grip.quaternion.copy(C).multiply(qq.setFromEuler(eul.set(.9 + Math.sin(t * 9) * .2 - w * 2.2, .3 + w * 1.4, Math.sin(t * 8) * .3))); goal.set(-.03, -.045, -.24).applyQuaternion(me.quaternion).add(me.position); if (w) goal.add(dir.set(0, .12 * w, .5 * ease(w * 1.3)).applyQuaternion(B)); grip.position.copy(goal)
        } else if (D.buckle > 0 && D.buckle < 1) { const q = 1 - ease(D.buckle * 1.5); put(me, B, .19 + q * .07, -.345, -.2, -.3, 1.15, -.25, 14, dt, camera); put(meL, B, -.19 - q * .07, -.345, -.2, -.3, -1.15, .25, 14, dt, camera) }
        else if (D.hold > 0) { put(me, B, .24, .06 + Math.sin(t * 1.3) * .012, -.27, 1.25, -.15, .15, 6, dt, camera); put(meL, B, -.24, .06 + Math.sin(t * 1.3 + 1) * .012, -.27, 1.25, .15, -.15, 6, dt, camera) }
        else if (D.reach > 0) { const y = D.yank; put(me, B, .245 + y * .16, -.335 + y * .14, -.125 - y * .28, -.3 + y * .5, 1.2 - y * 1.2, -.35, y ? 22 : 9, dt, camera); free(meL, -1) }
        else { free(me, 1); free(meL, -1) }
        clasp.forEach((g, i) => { g.visible = w >= 1; const q = D.buckle ? 1 - ease(D.buckle * 1.5) : 1; g.position.set((i ? 1 : -1) * q * .07, -.355 - q * .01 - D.snug * .03, -.255 + D.snug * .125).applyQuaternion(B).add(camera.position); g.quaternion.copy(B).multiply(qq.setFromEuler(eul.set(-.35, 0, (i ? -1 : 1) * q * .35))) })
        ring.visible = w >= 1; if (ring.visible) { const pin = dir.set(.115, -.345, -.135).applyQuaternion(B).add(camera.position); if (D.yank > .02 && D.hold === 0) { ring.position.copy(goal.set(0, -.03, -.095).applyQuaternion(me.quaternion).add(me.position)); ring.quaternion.copy(me.quaternion).multiply(qq.setFromEuler(eul.set(1.2, 0, 0))); cable.visible = true; cable.position.copy(pin); goal.copy(ring.position).sub(pin); cable.scale.set(1, goal.length(), 1); cable.quaternion.setFromUnitVectors(V(0, 1, 0), goal.normalize()) } else { cable.visible = false; if (D.hold > 0) ring.visible = false; else { ring.position.copy(pin); ring.quaternion.copy(B).multiply(qq.setFromEuler(eul.set(-.15, .1, 0))) } } }
      } else {
        // sem mochila: é a mão dela que chega, e o paraquedas abre para os dois
        const c = D.catch; free(me, 1); if (c > 0) { put(meL, C, -.13, -.05 + D.on * .13, -.44, .75 + D.on * .45, .1, -.1, 7, dt, camera); her.visible = true; put(her, C, -.15 - (1 - c) * .55, .1 + D.on * .13 + (1 - c) * .5, -.47 - (1 - c) * .2, -1.35, .3, 0, 14, dt, camera); ines.visible = true; ines.quaternion.copy(B).multiply(qq.setFromEuler(eul.set(.1, .4, .05))); ines.position.copy(camera.position).add(goal.set(-.36 - (1 - c) * 1.2, -.62 + (1 - c) * 1.6, -.74).applyQuaternion(B)); ines.still(t); ines.set('neck', .55, -.2, 0); ines.bones.ual.b.scale.setScalar(.001); ines.set('uar', -1.2, .4); for (const k of ['l', 'r']) { ines.set('th' + k, -.3 + Math.sin(t * 2 + (k === 'l')) * .1); ines.set('sh' + k, .6) } } else free(meL, -1)
      }
      if (chute.visible) { const o = keep ? camera.position : goal.copy(ines.position).add(dir.set(0, 1.62, .05).applyQuaternion(B)); chute.position.copy(o); if (keep) chute.position.add(dir.set(0, -.02, .08).applyQuaternion(B)); chute.quaternion.copy(B); if (D.on < .9) chute.quaternion.multiply(qq.setFromEuler(eul.set((1 - D.on) * .55 + Math.sin(t * 12) * .03, 0, Math.sin(t * 10) * .04))) }
    }
    const openUp = async () => { // o tranco: tudo para baixo, o pano estala e enche
      chute.visible = true; D.on = .001; snd.cloth(.5); d('on', .1, .4, k => k); d('chin', 1.3, .75); await hold(.4); snd.cloth(.6); snd.boom(.9); W.shake = 6; tween(W, 'shake', .12, 2.6); d('on', 1, 1.25, k => { const e = 1 - Math.pow(1 - k, 3); return e + Math.sin(k * Math.PI) * .12 }); d('lean', 0, .5); d('dive', -.02, 1.5); d('sway', 1.6, .5); tween(W, 'fall', .12, .9); tween(W, 'rush', .02, .8); d('legs', 2.6, .3)
      cam.pos.y = .5; tween(cam.pos, 'y', 0, 1.3); await hold(.35); snd.cloth(.6); snd.creak(); await hold(.5); d('legs', 0, 1.4); if (keep) { D.hold = 1; me.to('alca', 7); meL.to('alca', 7) } }
    const isle = U.isle.value; isle.set(-900, -500); U.hill.value = 0; tween(cam.pos, 'x', 0, 1.5); tween(cam.pos, 'y', 0, 1.5); tween(cam.pos, 'z', 0, 1.5)
    if (keep) {
      await hold(1.4); await prompt(PLANE.wear, 3.5); snd.cloth(.5); d('wear', 1, 1.5, k => k); await hold(.6); snd.cloth(.5); meL.to('alca', 9); await hold(.55); d('chin', -.62, .5); snd.cloth(.35); await hold(.35)
      me.to('frouxa', 12); meL.to('alca', 12); me.to('alca', 12); D.buckle = .01; tween(D, 'buckle', 1, 1.15, k => k); await hold(.75); snd.click(); snd.step('wood'); d('snug', 1, .5); await hold(.4); d('chin', -.1, .7); me.to('tensa', 7); meL.to('tensa', 7); say(PLANE.fall); await hold(2.1)
      const beat = setInterval(snd.heart, 700), was = film.stop; film.stop = () => { was(); clearInterval(beat) }; D.reach = 1; me.to('aberta', 9); d('chin', -.42, .8); await hold(.45); me.to('alca', 10); await prompt(PLANE.pull, 4); clearInterval(beat); film.stop = was
      snd.click(); d('yank', 1, .28); await hold(.24); await openUp()
    } else {
      await hold(1.8); say(PLANE.fall); await hold(2.6); D.catch = .01; scene.add(ines); ines.bones.uar.b.scale.setScalar(1); d('catch', 1, .8); her.to('aberta', 9); her.scale.setScalar(1); await hold(.72); her.to('alca', 14); snd.cloth(.4); snd.heart(); W.shake = 2.4; tween(W, 'shake', 1, .8); d('chin', .25, .8); await hold(1.3); await openUp()
    }
    // ---- pendurado: silêncio, a cúpula, depois a ilha
    isle.set(-190, -820); tween(U.hill, 'value', 1, 1.5); clearInterval(gust); flap = setInterval(() => snd.cloth(.05), 900); tween(W, 'alt', .022, 9, k => 1 - Math.pow(1 - k, 1.7)); W.yaw %= Math.PI * 2; yawW = W.yaw > Math.PI ? W.yaw - Math.PI * 2 : W.yaw; act((k, dt) => { yawW = damp(yawW, .2, 1.1, dt) }); d('sway', .75, 4)
    await hold(1.7); d('chin', keep ? .02 : .12, 1.6); await hold(4.2); d('chin', -.42, 1.6); d('legs', 1.4, 1); await hold(1.2); tween(W, 'alt', 0, 1.1); snd.cloth(.3); await hold(1.05)
    // ---- o mar
    film.stop(); film.stop = null; snd.splash(); snd.boom(1); clasp.forEach(g => { g.visible = false }); fade(1, .05); await hold(.22); actors.clear(); cabin.visible = sky.visible = grip.visible = body.visible = ring.visible = cable.visible = ines.visible = her.visible = false; sea.visible = true; W.alt = .02; Object.assign(W, { wet: 1, panic: 0, rush: 0, fall: 0, shake: .5, fire: 0, bub: 2.4 }); tween(W, 'bub', 1, 3); film.fog.setRGB(.006, .03, .042); film.fogD = .16; film.top = 3.4; cam.pos.set(0, 0, 0); cam.yaw = 0; cam.pitch = .95; cam.roll = .35; delete A.exposure; film.exposure = 2; film.beam = { p: V(-1.6, 5.2, -2.2), d: V(.24, -1, .3).normalize(), on: 1.6 }
    chute.children.forEach((o, i) => { o.visible = i < 2 }); chute.quaternion.setFromEuler(eul.set(.05, .6, .04)); chute.scale.set(.62, .1, .62); act((k, dt) => { chute.U.time.value += dt * .12; chute.U.open.value = 1; chute.position.set(-1.9 + k * .05, film.top - .85, -2.3) }); tween(cam, 'roll', -.1, 6); act((k) => { film.top = 3.0 + k * .22 }); me.visible = true; meL.visible = false; me.to('frouxa', 2); me.scale.setScalar(1)
    let arm = 0, grab = 0, rise = 0
    film.after = (dt, t, camera) => { arm = Math.min(1, arm + dt / 3); if (film.her) grab = Math.min(1, grab + dt / 1.5); if (film.rise) rise += dt; const k = ease(arm) * .16 + ease(rise) * .05
      me.position.set(.1 + Math.sin(t * .8) * .012, -.26 + k * 1.25, -.44).applyEuler(camera.rotation).add(camera.position); me.quaternion.copy(camera.quaternion).multiply(qq.setFromEuler(eul.set(.72, .12, -.25)))
      her.position.set(.115 + (1 - ease(grab)) * .1, .11 + (1 - ease(grab)) * .75 + k * .4, -.52).applyEuler(camera.rotation).add(camera.position); her.quaternion.copy(camera.quaternion).multiply(qq.setFromEuler(eul.set(-1.72, 2.75, .35))) }
    await fade(0, .7); snd.heart(); await hold(1.6); film.ring = .5; await hold(1); film.her = 1; her.visible = true; her.to('aberta', 9); await hold(1.35); her.to('alca', 10); snd.heart(); say(PLANE.sea); await hold(1.5); film.rise = 1; act(k => { film.top = Math.max(.3, film.top - k * .05); W.bub = 1 + k }); await hold(1.6); await fade(1, .5); film.her = film.rise = 0; film.ring = 0; film.after = null; grip.visible = true
  }
  const qq = new THREE.Quaternion()
  film.end = () => { clasp.forEach(g => { g.visible = false }); film.stop?.(); film.stop = null; film.her = film.rise = 0; film.ring = 0; film.after = null; film.beam = null; grip.visible = true; body.visible = chute.visible = ring.visible = cable.visible = false; actors.clear() }
  film.warm = (renderer, camera) => { calmSeat(); for (const o of [...run, ...bags, me, meL, sea, body, chute, ring, cable, ...clasp]) o.visible = true; return renderer.compileAsync(scene, camera) }
  calmSeat(); return film
}
