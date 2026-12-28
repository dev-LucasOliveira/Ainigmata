// Cenas em primeira pessoa filmadas na própria ilha: o despertar, e o que mais acontecer com você.
import * as THREE from 'three'
import { V, lerp, ease } from './cast.js'
import { height } from './world.js'
import * as snd from './sound.js'
import { createScenes } from './scenes.js'

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k)), VEST = 0xc4511c

export function createCinema({ scene, camera, cast, calm, world, low, cut, stage }) {
  const me = cast.hand({ sleeve: 0x27303a }), meL = cast.hand({ left: true, sleeve: 0x27303a }), body = new THREE.Group(), all = [me, meL, body]
  { // o colete que não é seu
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#d8d0b8'; x.fillRect(0, 0, 256, 128); for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(70,50,30,${Math.random() * .14})`; x.fillRect(Math.random() * 256, Math.random() * 128, 6, 3) } x.fillStyle = '#17130f'; x.font = '86px "Marker Felt", "Comic Sans MS", cursive'; x.textAlign = 'center'; x.translate(128, 94); x.rotate(-.05); x.fillText('23C', 0, 0)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const foam = new THREE.MeshStandardMaterial({ color: VEST, roughness: .78 }), web = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: .9 }), metal = new THREE.MeshStandardMaterial({ color: 0x9ea3a6, metalness: 1, roughness: .35 }), sh = new THREE.Shape(), W = .068, H = .17, R = .03
    sh.moveTo(-W + R, -H); sh.lineTo(W - R, -H); sh.quadraticCurveTo(W, -H, W, -H + R); sh.lineTo(W, H - R); sh.quadraticCurveTo(W, H, W - R, H); sh.lineTo(-W + R, H); sh.quadraticCurveTo(-W, H, -W, H - R); sh.lineTo(-W, -H + R); sh.quadraticCurveTo(-W, -H, -W + R, -H); const pad = new THREE.ExtrudeGeometry(sh, { depth: .035, bevelSize: .018, bevelThickness: .02, bevelSegments: 5, curveSegments: 8 })
    const vest = new THREE.Group(), add = (g, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; vest.add(m); return m }
    // origem nos olhos, +z para a frente: peito e coxas de quem está de joelhos, com o colete por cima
    const cloth = new THREE.MeshStandardMaterial({ color: 0x27303a, roughness: .95 }), jeans = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: .95 }), tilt = -.98, on = (u, d) => [-.42 + u * Math.cos(tilt) - d * Math.sin(tilt), .2 + u * Math.sin(tilt) + d * Math.cos(tilt)]
    add(new THREE.SphereGeometry(1, 32, 20).scale(.2, .3, .115), cloth, 0, -.5, .03, -.3)
    for (const s of [-1, 1]) { add(new THREE.CapsuleGeometry(.082, .4, 8, 20), jeans, s * .115, -.92, .22, Math.PI / 2 + .1, 0, s * -.12); add(pad, foam, s * .092, on(0, .03)[0], on(0, .03)[1], tilt, s * .13); for (const u of [-.09, .06]) add(new THREE.BoxGeometry(.155, .026, .006), web, s * .09, on(u, .09)[0], on(u, .09)[1], tilt, s * .13) }
    for (const u of [-.09, .06]) add(new THREE.BoxGeometry(.044, .038, .016), metal, 0, on(u, .096)[0], on(u, .096)[1], tilt)
    const tag = add(new THREE.PlaneGeometry(.108, .056), new THREE.MeshStandardMaterial({ map: t, roughness: .8 }), .094, on(.115, .0875)[0], on(.115, .0875)[1], tilt, .13, Math.PI); tag.castShadow = false; body.add(vest) }
  all.forEach(o => { o.visible = false; scene.add(o) })

  const A = new Map(), actors = new Set(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = V(); let clock = 0
  const S = { on: false, p: V(), yaw: 0, pitch: 0, roll: 0, shake: 0, torch: 0, body: 0, set: {}, sound: {}, after: null, calm }
  const tween = (o, k, to, s, f = ease) => { const from = o[k] ?? 0; let m = A.get(o); if (!m) A.set(o, m = {}); m[k] = { a: 0, s, on: x => { o[k] = lerp(from, to, f(x)) } } }
  const cam = (p, yaw, pitch, roll, s, f) => { tween(S.p, 'x', p.x, s, f); tween(S.p, 'y', p.y, s, f); tween(S.p, 'z', p.z, s, f); tween(S, 'yaw', yaw, s, f); tween(S, 'pitch', pitch, s, f); tween(S, 'roll', roll, s, f) }
  const act = f => { let k = 0; const a = dt => { k += dt; if (f(k, dt) === false) actors.delete(a) }; actors.add(a); return () => actors.delete(a) }
  const stopTweens = o => { const m = A.get(o); if (m) for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'roll']) delete m[k] }
  const begin = o => { A.clear(); actors.clear(); if (me.parent !== scene) scene.add(me, meL); Object.assign(S, { on: true, first: null, tremor: undefined, beam: null, rotor: null, motor: null, throttle: null, water: false, stage: null, yaw: 0, pitch: 0, roll: 0, shake: 0, torch: 0, body: 0, set: {}, sound: {}, after: null }, o); all.forEach(x => { x.visible = false; x.rel = null }) }
  const end = () => { S.on = false; S.stage = S.beam = null; stage(null); scene.add(me, meL); world.planks.rotation.x = world.planks.position.y = 0; world.state.ponta = 1; A.clear(); actors.clear(); all.forEach(o => { o.visible = false }); reach = 0 }
  /** Mão num ponto do mundo, chegando com inércia. */
  const put = (h, p, rx, ry, rz, rate, dt) => { q.setFromEuler(e.set(rx, ry, rz, 'YXZ')); if (!h.rel) { h.rel = p.clone(); h.quaternion.copy(q) } const s = 1 - Math.exp(-dt * rate); h.rel.lerp(p, s); h.quaternion.slerp(q, s); h.position.copy(h.rel); h.visible = true }
  const face = (x, z) => Math.atan2(-(x - S.p.x), -(z - S.p.z))

  let reach = 0
  const scenes = createScenes({ S, me, meL, all, scene, camera, cast, world, low, tween, cam, act, stopTweens, begin, cut, stage })
  const api = {
    S, end, all, ...scenes,
    /** A mão esquerda se estende para o que está à frente enquanto você faz alguma coisa. */
    gesture(on, t, dt) {
      reach = damp(reach, on ? 1 : 0, on ? 5 : 7, dt); meL.visible = reach > .02; if (!meL.visible) return
      meL.to(on && Math.sin(t * 1.7) > -.2 ? 'aberta' : 'alca', 4); v.set(-.2 + Math.sin(t * 1.1) * .015, -.62 + reach * .42 + Math.sin(t * 1.9) * .012, -.3 - reach * .2 + Math.sin(t * 2.6) * .018); meL.position.copy(v).applyQuaternion(camera.quaternion).add(camera.position); q.setFromEuler(e.set(.25 + Math.sin(t * 1.7) * .06, -.28, .25, 'YXZ')); meL.quaternion.copy(camera.quaternion).multiply(q); meL.update(dt, t, .3)
    },
    update(t, dt) {
      clock += dt; for (const [o, m] of A) { for (const k in m) { const a = m[k]; a.a = Math.min(1, a.a + dt / a.s); a.on(a.a); if (a.a === 1) delete m[k] } }
      for (const a of [...actors]) a(dt)
      S.first?.(t, dt)
      const s = (calm ? .15 : 1) * S.shake, n = (a, b) => Math.sin(t * a) * Math.sin(t * b + a)
      camera.position.set(S.p.x + n(23, 7) * .02 * s, S.p.y + n(29, 11) * .02 * s + Math.sin(t * 1.4) * .003, S.p.z); camera.rotation.set(S.pitch + n(17, 9) * .012 * s, S.yaw + n(13, 21) * .01 * s, S.roll + n(11, 5) * .02 * s)
      body.visible = S.body > 0; if (body.visible) { body.rotation.y = S.yaw + Math.PI; body.position.copy(S.p) }
      S.after?.(dt, t); for (const h of [me, meL]) if (h.visible) h.update(dt, t, S.tremor ?? .25)
    },
    /** Areia no rosto, a mão que se mexe, o colete, as pegadas, a ilha. Termina de pé, em (x, z). */
    wake: (x, z, floor, yaw) => async ({ hold, fade }) => {
      const at = (dx, dz, up) => V(x + dx, height(x + dx, z + dz) + up, z + dz); begin({ sound: { sea: 0 }, set: { lift: 1.6, flash: 0 } }); const bolt = (v, s, d) => { S.set.flash = v; tween(S.set, 'flash', .06, s); setTimeout(() => snd.thunder(d), d * 900) }; S.p.copy(at(.35, .1, .17)); S.yaw = -.75; S.roll = 1.38; S.pitch = .02
      let push = 0, kneel = 0, off = 0; const f = V(-Math.sin(-.75), 0, -Math.cos(-.75)), side = V(f.z, 0, -f.x); me.to('frouxa', 9); meL.to('frouxa', 9)
      S.after = (dt) => { const g = (h, a, b, u, rx, ry, rz) => { v.set(x + .35 + f.x * a + side.x * b, 0, z + .1 + f.z * a + side.z * b); v.y = height(v.x, v.z) + u; v.addScaledVector(S.p, 0); if (off) v.y -= off * .5; put(h, v, rx, ry, rz, 8, dt) }
        g(me, .56, .16 - push * .4, .035 + push * .01, -.05, S.yaw + 1.15 - push * 1.25, push ? 0 : .12); if (push) g(meL, .46, .2, .045, -.05, S.yaw + .15, 0) }
      setTimeout(() => S.on && bolt(.8, 1.6, .8), 900); await fade(0, 1.1); await hold(.5); me.to('risco', 3); await hold(.45); me.to('frouxa', 4); snd.step('wet'); await hold(.55); await fade(1, .16); await fade(0, .3)
      push = 1; me.to('plana', 8); meL.to('plana', 8); snd.step('wet'); await hold(.35); S.shake = .8; cam(at(.05, .3, .62), -.55, -.45, .12, 1.25); await hold(1.15); snd.step('wet')
      S.body = 1; off = 1; cam(at(0, .1, 1.02), -.4, -1.02, 0, .8); await hold(.75); bolt(1, 1.8, .4); await hold(1.1) // no peito: 23C
      S.body = 0; cam(at(-.1, -.5, 1.35), Math.PI - .02, -.62, 0, 1); await hold(.95); bolt(.9, 1.8, 1.2); await hold(1.1) // as pegadas entram no mar
      snd.step('wet'); cam(V(x, floor + 1.62, z), yaw + Math.PI * 2 * Math.round((S.yaw - yaw) / (Math.PI * 2)), -.02, 0, 1.3); tween(S.set, 'lift', 0, 1.3); await hold(1.3)
    },
  }
  for (const f of scenes.sets) { f.update = (t, dt) => api.update(t, dt); Object.defineProperty(f, 'sound', { get: () => S.sound }) }
  return api
}
