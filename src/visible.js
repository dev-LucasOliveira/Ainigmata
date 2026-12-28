// Só desenha o que aparece. Cada quadro tem três passadas (tela, reflexo no mar, sombra da lanterna),
// e cada uma recebe só as plantas que cabem no campo de visão dela.
import * as THREE from 'three'

// Luz que não alcança o ponto não entra na conta daquele pixel (mesma imagem, menos trabalho).
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight,', 'if ( directLight.visible ) RE_Direct( directLight,')

const SHADOW_FAR = 26, frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), box = new THREE.Box3(), sph = new THREE.Sphere(), dir = new THREE.Vector3(), eye = new THREE.Vector3(), mid = new THREE.Vector3()

export function createVisible(moon, inside) {
  const cells = [], things = [], openings = []
  let P, off = false, portals = null, sea = null, spot = null

  const inView = (x, y, z, r) => { if (off) return true; for (let i = 0; i < 4; i++) { const n = P[i].normal; if (n.x * x + n.y * y + n.z * z + P[i].constant < -r) return false } return true }
  const inPortal = (x, y, z, r) => off || !portals || portals.some(p => p.every(q => q.normal.x * x + q.normal.y * y + q.normal.z * z + q.constant > -r))
  const inBeam = (x, y, z, r) => {
    if (!spot) return false
    if (off) return true
    const dx = x - spot.position.x, dy = y - spot.position.y, dz = z - spot.position.z, d = Math.hypot(dx, dy, dz)
    return d < r || (d < SHADOW_FAR + r && Math.acos(Math.min(1, Math.max(-1, (dx * dir.x + dy * dir.y + dz * dir.z) / d))) - Math.asin(r / d) < spot.angle + .03)
  }

  // As cópias ficam em ordem [tela | só reflexo | só sombra | resto]; cada passada desenha até a sua marca.
  const layer = (meshes, n, mirrored = true) => {
    const s = { meshes, src: null, order: new Int32Array(n).fill(-1), next: new Int32Array(n), cls: new Uint8Array(n), n: [0, 0, 0, n] }
    for (const m of meshes) {
      m.instanceMatrix = meshes[0].instanceMatrix; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      m.onBeforeRender = (_r, _s, cam) => { m.count = cam === s.cam ? s.n[0] : mirrored ? s.n[1] : 0 }
      m.onBeforeShadow = (_r, _o, _c, sc) => { m.count = sc === moon.shadow.camera ? s.n[3] : s.n[2] }
    }
    s.src = meshes[0].instanceMatrix.array.slice(); return s
  }
  const arrange = (s, cam, all) => {
    const { cls, next, order, n } = s; let k = 0; s.cam = cam
    for (let c = 0; c < 4; c++) { for (let i = 0; i < cls.length; i++) if (cls[i] === c) next[k++] = i; n[c] = k }
    const show = all || n[2] > 0; for (const m of s.meshes) m.visible = show
    if (!show) return
    let same = true; for (let i = 0; i < k && same; i++) same = next[i] === order[i]
    if (same) return
    const a = s.meshes[0].instanceMatrix.array
    for (let i = 0; i < k; i++) { order[i] = next[i]; const o = next[i] * 16; for (let j = 0; j < 16; j++) a[i * 16 + j] = s.src[o + j] }
    s.meshes[0].instanceMatrix.needsUpdate = true
  }

  return {
    cells, things,
    /** Um bloco de plantas: `full` de perto, `light` (opcional) de longe e para a sombra. */
    addCell(full, light, { far, near, shadow, reflect }) {
      const n = full[0].count, s = new Float32Array(n * 4), m = new THREE.Matrix4(), whole = new THREE.Sphere()
      box.makeEmpty(); for (const f of [...full, ...light]) { f.geometry.computeBoundingBox(); box.union(f.geometry.boundingBox) } box.getBoundingSphere(whole)
      for (let i = 0; i < n; i++) { full[0].getMatrixAt(i, m); sph.copy(whole).applyMatrix4(m); s.set([sph.center.x, sph.center.y, sph.center.z, sph.radius + .12], i * 4) }
      cells.push({ s, n, far, near: light.length ? near : far, shadow, reflect, c: full[0].boundingSphere, full: layer(full, n, !light.length), light: light.length ? layer(light, n) : null })
    },
    /** Uma abertura da estação: centro, metade da largura e da altura, e o lado de fora. */
    addOpening(c, w, h, out, open = () => true) {
      const side = new THREE.Vector3(out.z, 0, -out.x), at = (a, b) => c.clone().addScaledVector(side, a * w).add(new THREE.Vector3(0, b * h, 0))
      openings.push({ c, w, h, out, side, open, corners: [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], r: Math.hypot(w, h) })
    },
    /** Objetos soltos: somem quando ficam pequenos demais na tela ou atrás das paredes da estação. */
    addThings(root, skip) {
      root.updateMatrixWorld(true); const inst = new Set(cells.flatMap(c => [...c.full.meshes, ...(c.light?.meshes ?? [])]))
      const walk = o => {
        if (skip.has(o)) return
        if (o.isMesh && !inst.has(o) && !o.userData.wall) {
          box.setFromObject(o).getBoundingSphere(sph)
          if (sph.radius < 40) {
            things.push({ o, x: sph.center.x, y: sph.center.y, z: sph.center.z, r: sph.radius + .1, far: THREE.MathUtils.clamp(sph.radius * 80, 16, 160), room: inside(sph.center.x, sph.center.z) && sph.center.y < openings[0].c.y + 2 })
            if (sph.radius < .8 && !o.material.isMeshBasicMaterial) o.layers.set(1)
          }
        }
        o.children.forEach(walk)
      }
      walk(root)
    },
    update(cam, { indoors, seaY, light, all, uncut = false }) {
      off = uncut // só para conferir: tudo que está no alcance, sem corte por visão
      cam.updateMatrixWorld(); frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); P = frustum.planes; eye.copy(cam.position)
      sea = seaY; spot = light; if (spot) dir.copy(spot.target.position).sub(spot.position).normalize()
      // de dentro, o lado de fora só existe através das aberturas; de fora, a sala também
      portals = null; let room = indoors
      if (indoors) {
        portals = []
        for (const o of openings) {
          if (!o.open()) continue
          mid.copy(o.c).sub(eye); const depth = mid.dot(o.out)
          if (Math.hypot(mid.x, mid.z) < o.w + .5) { portals = null; break }
          if (depth < .05 || !inView(o.c.x, o.c.y, o.c.z, o.r)) continue
          const ps = o.corners.map((a, i) => { const p = new THREE.Plane().setFromCoplanarPoints(eye, a, o.corners[(i + 1) % 4]); return p.distanceToPoint(o.c) < 0 ? p.negate() : p })
          ps.push(new THREE.Plane().setFromNormalAndCoplanarPoint(o.out, o.c)); portals.push(ps)
        }
      } else for (const o of openings) { mid.copy(eye).sub(o.c); if (o.open() && mid.dot(o.out) > -.6 && mid.length() < 60 && inView(o.c.x, o.c.y, o.c.z, o.r + .3)) room = true }

      for (const t of things) { const d = Math.hypot(t.x - eye.x, t.y - eye.y, t.z - eye.z) - t.r; t.o.visible = all || (d < t.far && (t.room ? room || off : inPortal(t.x, t.y, t.z, t.r + .3))) }

      for (const c of cells) {
        const { s, n, full, light: lite } = c, b = c.c, f = full.cls, l = lite?.cls, d = Math.hypot(b.center.x - eye.x, b.center.z - eye.z) - b.radius
        const mirror = sea !== null && c.reflect, near = d < c.far && (inView(b.center.x, b.center.y, b.center.z, b.radius) || (mirror && inView(b.center.x, 2 * sea - b.center.y, b.center.z, b.radius)) || (c.shadow && inBeam(b.center.x, b.center.y, b.center.z, b.radius)))
        f.fill(3); l?.fill(3)
        if (near) for (let i = 0; i < n; i++) {
          const x = s[i * 4], y = s[i * 4 + 1], z = s[i * 4 + 2], r = s[i * 4 + 3], q = Math.hypot(x - eye.x, z - eye.z)
          if (q > c.far + r || !inPortal(x, y, z, r)) continue
          const m = mirror && inView(x, 2 * sea - y, z, r) ? 1 : 3, k = inView(x, y, z, r) ? 0 : m, cast = c.shadow && inBeam(x, y, z, r) ? 2 : 3
          if (!l) f[i] = Math.min(k, cast); else if (q < c.near) { f[i] = k; l[i] = Math.min(m, cast) } // o reflexo usa a versão leve
          else l[i] = Math.min(k, cast)
        }
        arrange(full, cam, all); if (lite) arrange(lite, cam, all)
      }
    },
  }
}
