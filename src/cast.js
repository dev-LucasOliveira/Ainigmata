// O elenco esculpido em blender/cast.py: mãos com ossos, pessoas, helicóptero, barco, poltrona, caranguejo.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'

export const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = THREE.MathUtils.lerp, ease = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k) }
const q = new THREE.Quaternion(), e = new THREE.Euler(), X = V(1, 0, 0)
// quanto cada junta dobra além do repouso: base, meio, ponta. t = polegar
const POSE = {
  solta: { f: [0, 0, 0], t: 0 }, aberta: { f: [-.28, -.3, -.2], t: -.25 }, tensa: { f: [-.42, .25, .3], t: -.35 }, alca: { f: [.95, 1.25, .75], t: .75 }, punho: { f: [1.15, 1.35, .9], t: .95 },
  frouxa: { f: [.45, .75, .4], t: .3 }, risco: { f: [.75, .85, .5], t: .8 }, plana: { f: [-.16, -.26, -.16], t: -.1 },
}
const thumbAxis = V(-.5, .78, -.2).cross(V(.75, .1, -.65)).normalize()

export async function loadCast() {
  const L = new GLTFLoader(), src = {}; await Promise.all(['hand', 'person', 'heli', 'boat', 'seat', 'crab'].map(async n => { src[n] = (await L.loadAsync(`models/cast/${n}.glb`)).scene }))
  const skinned = (name, tint) => {
    const o = clone(src[name]), bones = {}; o.traverse(m => {
      if (m.isBone) bones[m.name.replace(/_\d+$/, '')] = { b: m, rest: m.quaternion.clone(), p: m.position.clone() }
      if (m.isMesh) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; const c = tint?.[m.name]; if (c === null) m.visible = false; else if (c != null) { m.material = m.material.clone(); m.material.color.set(c) } }
    }); return { o, bones, set(n, x = 0, y = 0, z = 0) { const k = bones[n]; k.b.quaternion.copy(k.rest).multiply(q.setFromEuler(e.set(x, y, z))) } }
  }
  const rigid = n => { const o = clone(src[n]); o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true }); return o }
  return {
    src, rigid,
    /** Mão com antebraço. Aponta para −z, palma para baixo, punho na origem. */
    hand({ left = false, skin = 0xffffff, sleeve = 0x2c3138, watch = false } = {}) {
      const r = skinned('hand', { pele: skin, manga: sleeve }), g = new THREE.Group(), cur = { f: [0, 0, 0, 0].map(() => [0, 0, 0]), t: 0 }; let goal = POSE.solta, speed = 6, seed = Math.random() * 9; g.add(r.o)
      if (left) { r.o.scale.x = -1; r.o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.side = THREE.DoubleSide; if (m.material.normalScale) m.material.normalScale.x *= -1 } }) }
      if (watch) { // o relógio de Inês: é por ele que você a reconhece
        const w = new THREE.Group(), strap = new THREE.Mesh(new THREE.TorusGeometry(.0305, .0042, 8, 40).scale(1.06, .92, 2.4), new THREE.MeshStandardMaterial({ color: 0x3a1c10, roughness: .7 })), body = new THREE.Mesh(new THREE.CylinderGeometry(.0185, .0195, .009, 32), new THREE.MeshStandardMaterial({ color: 0xb9b2a2, metalness: 1, roughness: .28 }))
        const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#e9e2cf'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#16120c'; x.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i / 6 * Math.PI; x.lineWidth = i % 3 ? 3 : 7; x.beginPath(); x.moveTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); x.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58); x.stroke() } for (const [a, l, b] of [[2.2, 28, 7], [-.4, 44, 4]]) { x.lineWidth = b; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(a) * l, 64 + Math.sin(a) * l); x.stroke() }
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const face = new THREE.Mesh(new THREE.CircleGeometry(.0165, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: .2, emissive: 0x9fb98a, emissiveMap: t, emissiveIntensity: .12 }))
        body.position.y = .0275; face.position.y = .0322; w.add(strap, body, face); w.position.set(0, -.001, .024); w.traverse(m => { if (m.isMesh) m.castShadow = true }); g.add(w); g.watch = w
      }
      Object.assign(g, {
        bones: r.bones, to(name, s = 6) { goal = POSE[name]; speed = s }, mix(a, b, k) { goal = { f: POSE[a].f.map((v, i) => lerp(v, POSE[b].f[i], k)), t: lerp(POSE[a].t, POSE[b].t, k) }; speed = 14 },
        update(dt, t, tremor = 0) {
          ['i', 'm', 'r', 'p'].forEach((k, n) => { for (let j = 0; j < 3; j++) { const s = 1 - Math.exp(-dt * speed * (1 - n * .11)); cur.f[n][j] += (goal.f[j] - cur.f[n][j]) * s; const live = Math.sin(t * 1.3 + n * .8 + seed) * .02 + Math.sin(t * 31 + n * 2.1) * tremor * .06; r.set(k + (j + 1), -(cur.f[n][j] + live), 0, j ? 0 : (n - 1.4) * (goal === POSE.tensa ? .09 : 0)) } })
          cur.t += (goal.t - cur.t) * (1 - Math.exp(-dt * speed)); for (let j = 0; j < 3; j++) { const k = r.bones['t' + (j + 1)]; k.b.quaternion.copy(k.rest).multiply(q.setFromAxisAngle(thumbAxis, cur.t * [.45, .55, .6][j] + Math.sin(t * 29 + j) * tremor * .04)) }
          r.set('hand', Math.sin(t * 27) * tremor * .05, 0, Math.sin(t * 23) * tremor * .05)
        },
      })
      g.update(9, 0); return g
    },
    /** Pessoa. Olha para +z, pés na origem. */
    person({ coat = 0x5a4a38, pants = 0xffffff, skin = 0xffffff, long = false, pack = false, hair = 0xffffff } = {}) {
      const r = skinned('person', { casaco: coat, calca: pants, rosto: long ? null : skin, rostoines: long ? skin : null, maos: skin, cabelo: long ? null : hair, cabelao: long ? hair : null, mochila: pack ? 0xffffff : null }), g = new THREE.Group(); g.add(r.o)
      const hips = r.bones.hips.b, y0 = hips.position.y
      return Object.assign(g, {
        set: r.set, bones: r.bones,
        still(t = 0, s = 0) { hips.position.y = y0; r.set('hips'); r.set('spine', Math.sin(t * 1.5 + s) * .012); r.set('neck', 0, 0, Math.sin(t * .4 + s) * .12); for (const [k, m] of [['l', 1], ['r', -1]]) { r.set('ua' + k, -.06, -.05 * m); r.set('fa' + k, -.25); r.set('th' + k); r.set('sh' + k); r.set('ft' + k) } },
        /** p = fase do passo; f = 0 andar, 1 correr */
        walk(p, f = 0) {
          const A = .45 + f * .5; hips.position.y = y0 - .03 + Math.abs(Math.cos(p)) * (.03 + f * .05); r.set('hips', f * .16, 0, Math.sin(p) * .08); r.set('spine', .05 + f * .14, 0, -Math.sin(p) * .16); r.set('neck', -f * .2)
          for (const [k, m] of [['l', 0], ['r', Math.PI]]) { const s = Math.sin(p + m), c = Math.cos(p + m); r.set('th' + k, -s * A - f * .15); r.set('sh' + k, .12 + Math.max(0, c) * (.7 + f * .95)); r.set('ft' + k, s * .25); r.set('ua' + k, s * (.4 + f * .55), (k === 'l' ? -1 : 1) * .1); r.set('fa' + k, -.3 - f * 1.1 - Math.max(0, -s) * .3) }
        },
        sit(t = 0, s = 0) { g.still(t, s); hips.position.y = y0 - .42; for (const k of ['l', 'r']) { r.set('th' + k, -1.5, (k === 'l' ? -1 : 1) * .06); r.set('sh' + k, 1.42); r.set('ua' + k, -.35); r.set('fa' + k, -1.05) } },
        wave(t, k = 'r') { const m = k === 'l' ? -1 : 1; r.set('ua' + k, -.2, m * 2.5); r.set('fa' + k, 0, m * (.35 + Math.sin(t * 7) * .35)) },
      })
    },
    heli() {
      const g = rigid('heli'), dark = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: .6 }), blur = new THREE.MeshBasicMaterial({ color: 0x8f9aa5, transparent: true, opacity: .045, side: THREE.DoubleSide, depthWrite: false }), top = new THREE.Group(), tail = new THREE.Group()
      for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(5.6, .03, .26).translate(2.9, 0, 0), dark); b.rotation.set(.06, i * Math.PI / 2, -.02); b.castShadow = true; top.add(b); const c = new THREE.Mesh(new THREE.BoxGeometry(.8, .1, .02).translate(.4, 0, 0), dark); c.rotation.z = i * Math.PI / 2; tail.add(c) }
      const d = new THREE.Mesh(new THREE.CircleGeometry(5.7, 48).rotateX(-Math.PI / 2), blur); top.position.set(0, 3.06, -.3); tail.position.set(.14, 2.62, -6.45); tail.rotation.y = Math.PI / 2; d.position.copy(top.position); g.add(top, tail, d)
      const red = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff2010 })), white = new THREE.Mesh(new THREE.SphereGeometry(.13, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 13, 11) })); red.position.set(0, .72, .2); white.position.set(0, .75, 2.1); g.add(red, white)
      return Object.assign(g, { spin(t) { top.rotation.y = t * 21; tail.rotation.x = 0; tail.children.forEach((c, i) => { c.rotation.z = t * 47 + i * Math.PI / 2 }); red.material.color.setRGB(t % 1.1 < .16 ? 14 : .3, .06, .03) } })
    },
  }
}
/** Placas soltas (papel, fumaça, bolha, espuma): cada uma é um retângulo guiado por fn(i, t, objeto) */
export function swarm(n, mat, size, fn) {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(...size), mat, n), d = new THREE.Object3D(); m.frustumCulled = false
  m.tick = (t, dt, cam) => { for (let i = 0; i < n; i++) { d.scale.setScalar(1); d.rotation.set(0, 0, 0); if (fn(i, t, d, dt, cam) === false) d.scale.setScalar(0); d.updateMatrix(); m.setMatrixAt(i, d.matrix) } m.instanceMatrix.needsUpdate = true }
  return m
}
export const puff = (inner = 'rgba(255,255,255,.5)') => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, r = Math.random() * 30, X = 64 + Math.cos(a) * r, Y = 64 + Math.sin(a) * r, g = x.createRadialGradient(X, Y, 0, X, Y, 34); g.addColorStop(0, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128) } return new THREE.CanvasTexture(c) }
