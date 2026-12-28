// Mede o que é desenhado e quanto disso cabe na tela (só em desenvolvimento).
// No console:  await (await import('/historia/visao.js')).medir()
import * as THREE from 'three'
export const LUGARES = { praia: [8, 15.5, -.35, -.05], mar: [6, 17, 3.1, -.05], fogueira: [15, 11, 0, -.2], trilha: [2, -8, 0, 0], mata: [-14, -30, 1.2, 0], lampiao: [2, -27, 0, 0], patio: [0, -52, 0, 0], estacao: [0, -61, 1.5, -.1], 'estacao-porta': [0, -63, 3.14, 0], ponta: [30, -8, -1.5, 0] }
export async function medir(so) {
  const G = window.__game, r = G.renderer, out = {}, gl = r.getContext(), px = new Uint8Array(4), f = new THREE.Frustum(), m = new THREE.Matrix4(), s = new THREE.Sphere()
  const med = a => a.sort((x, y) => x - y)[a.length >> 1]
  for (const [nome, [x, z, y, p]] of Object.entries(LUGARES)) {
    if (so && !so.includes(nome)) continue
    await window.__see(x, z, y, p, 60)
    f.setFromProjectionMatrix(m.multiplyMatrices(G.camera.projectionMatrix, G.camera.matrixWorldInverse))
    let des = 0, vis = 0, malhas = 0
    G.scene.traverseVisible(o => {
      if (!o.isMesh || !o.layers.test(G.camera.layers) || (o.frustumCulled && !f.intersectsObject(o)) || o.material.colorWrite === false) return
      const t = (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; malhas++
      if (!o.isInstancedMesh) { des += t; vis += t; return }
      o.geometry.boundingSphere ?? o.geometry.computeBoundingSphere()
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); s.copy(o.geometry.boundingSphere).applyMatrix4(m); des += t; if (f.intersectsSphere(s)) vis += t }
    })
    r.info.autoReset = false; r.info.reset(); window.__frame(); const tri = r.info.render.triangles, calls = r.info.render.calls; r.info.autoReset = true
    const ms = []; for (let k = 0; k < 7; k++) { const a = performance.now(); for (let i = 0; i < 6; i++) window.__frame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms.push((performance.now() - a) / 6) }
    out[nome] = { ms: +med(ms).toFixed(1), chamadas: calls, Mtri: +(tri / 1e6).toFixed(2), telaMtri: +(des / 1e6).toFixed(2), naVisao: Math.round(vis / des * 100) + '%', malhas }
  }
  return out
}

/** Prova: em cada lugar gira 360° e compara a imagem com corte e sem corte. Devolve os pixels que mudaram. */
export async function conferir(so, { voltas = 12, porta = false, sabotar = false } = {}) {
  const G = window.__game, { renderer: r, scene, camera: c, spot, world: w } = G, N = 384, rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.UnsignedByteType }), A = new Uint8Array(N * N * 4), B = new Uint8Array(N * N * 4), out = {}
  for (const [nome, [x, z, , ]] of Object.entries({ ...LUGARES, janela: [-3.4, -62, 0, 0], galpao: [6.5, -62, 0, 0], fachada: [3, -52, 0, 0], leste: [15, -62, 0, 0], oeste: [-12, -62, 0, 0] })) {
    if (so && !so.includes(nome)) continue
    await window.__see(x, z, 0, 0, 60)
    w.setDoor(porta); await new Promise(f => setTimeout(f, 1500))
    // de noite a diferença se esconde no escuro: clareia tudo para comparar
    w.hemi.intensity = 9; w.moon.intensity = 12; scene.environmentIntensity = 6; spot.intensity = 400
    const dentro = w.inside(x, z), res = []; let luz = 0
    for (let k = 0; k < voltas; k++) {
      c.rotation.set([-.35, 0, .3][k % 3], k / voltas * 6.283, 0); c.updateMatrixWorld()
      const d = new THREE.Vector3(0, 0, -1).applyEuler(c.rotation); spot.position.copy(c.position).addScaledVector(d, .5); spot.target.position.copy(spot.position).addScaledVector(d, 10); spot.target.updateMatrixWorld(); spot.updateMatrixWorld()
      const foto = (uncut, buf) => { if (sabotar && !uncut) { c.fov *= .8; c.updateProjectionMatrix() } w.visible.update(c, { indoors: dentro, seaY: w.sea.visible ? w.tide : null, light: spot, all: false, uncut }); if (sabotar && !uncut) { c.fov /= .8; c.updateProjectionMatrix() } r.setRenderTarget(rt); r.render(scene, c); r.readRenderTargetPixels(rt, 0, 0, N, N, buf); r.setRenderTarget(null) }
      foto(true, B); foto(false, A); let n = 0, max = 0; for (let i = 0; i < B.length; i += 4) luz += B[i + 1]; for (let i = 0; i < A.length; i++) { const e = Math.abs(A[i] - B[i]); if (e > 3) n++; if (e > max) max = e } res.push(n ? `${k}:${n}/${max}` : 0)
    }
    out[nome] = res.every(v => !v) ? `igual (claridade ${Math.round(luz / voltas / N / N)})` : res.join(' ')
  }
  w.setDoor(false); rt.dispose(); return out
}
