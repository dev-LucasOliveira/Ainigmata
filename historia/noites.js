// Joga noites inteiras dentro do navegador, pela interface de verdade (só em desenvolvimento).
// No console:  (await import('/historia/noites.js')).run()   e depois   window.__noites
import { ACTIONS, ENDINGS, LAST, newNight, can, apply, frozen, endingOf } from '/src/rules.js'
import { PIT } from '/src/world.js'
import { ACTION_TEXT, RIGHT_PHRASE, RIGHT_KNOT, DEATHS } from '/src/story.js'
const real = window.__realTimeout ??= window.setTimeout.bind(window), rest = ms => new Promise(r => real(r, ms)), G = () => window.__game
function paths(known) { // caminho mais curto até cada final
  const seen = new Set(), found = {}, queue = [newNight(known)]
  while (queue.length) {
    const s = queue.shift(), k = (s.path[0] ?? '') + s.t + [...s.f].sort(); if (seen.has(k)) continue; seen.add(k); if (frozen(s)) continue
    const e = endingOf(s), last = s.path.at(-1); if (e && !found[e] && s.path.length) found[e] = s.path
    for (const n in ACTIONS) if (!(LAST.has(last) && !(last === 'tx_dela' && n === 'atravessar')) && can(n, s).ok) queue.push(apply(n, s))
  }
  return found
}
/** Onde dá para chegar a pé, saindo da praia. */
const maps = {}
export function reach(open = true, bridge = false) {
  if (maps[[open, bridge]]) return maps[[open, bridge]]
  const w = G().world, was = w.state.open, wasB = w.state.bridge; w.setDoor(open); w.state.bridge = bridge
  const step = .3, free = (x, z) => w.floorAt(x, z) > w.tide - .75 && !(z < -74 && w.floorAt(x, z) < 2.5) && !w.boxes.some(b => x > b[0] - .34 && x < b[1] + .34 && z > b[2] - .34 && z < b[3] + .34) && !w.solids.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + .24)
  const seen = new Map(), q = [[19, 68]]; q[0] = [Math.round(5.6 / step), Math.round(20.4 / step)]
  while (q.length) { const [i, j] = q.pop(), k = i + ',' + j; if (seen.has(k) || !free(i * step, j * step)) continue; seen.set(k, [i * step, j * step]); q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]) }
  w.setDoor(was); w.state.bridge = wasB; return maps[[open, bridge]] = [...seen.values()]
}
const frames = () => Promise.race([new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), rest(3000)])
const buttons = () => [...document.querySelectorAll('#card button')], click = t => { const b = buttons().find(b => b.textContent === t); b?.click(); return !!b }
async function goTo(id, ground) {
  const g = G(), [x, z, r] = g.world.spots[id], near = ground.filter(([a, b]) => Math.hypot(a - x, b - z) < r - .1).sort((p, q) => Math.abs(Math.hypot(p[0] - x, p[1] - z) - 1.1) - Math.abs(Math.hypot(q[0] - x, q[1] - z) - 1.1))
  for (const [a, b] of near.filter((_, i) => i % Math.ceil(near.length / 12) === 0)) { g.pos.set(a, g.world.floorAt(a, b), b); g.face(Math.atan2(-(x - a), -(z - b))); await frames(); if (g.target === id) return true }
  return false
}
async function settle(solve, until, ms = 25000) { // passa as falas, resolve enigmas e escolhas
  const t0 = performance.now(); while (!until()) { if (performance.now() - t0 > ms) return false; G().skip(); solve?.(); await rest(30) } return true
}
function solver(n) {
  const text = ACTION_TEXT[n]; let done = false, m = 42
  return () => {
    const bs = buttons(); if (!bs.length || title()) return; if (bs.at(-1).textContent === 'Não gravar nada' || bs.length === 4 && !document.querySelector('#card.modal')) return bs[0].click(); if (click(text.label)) return
    if (done) return
    const keys = document.querySelectorAll('#card .keys button'); if (keys.length) { done = true;[4, 2, 5, 4, 0].forEach(i => keys[i].click()); return }
    if (text.puzzle === 'clock' && bs.some(b => b.textContent === '−5')) { while (m !== 11) { const d = m - 11 >= 5 ? '−5' : '−1'; click(d); m -= d === '−5' ? 5 : 1 } done = true; return click('Soltar o ponteiro aqui') }
    if (text.puzzle === 'phrase' && bs.at(-1).textContent === 'Não dizer nada') { done = true; bs[RIGHT_PHRASE].click() }
    if (text.puzzle === 'knot' && bs.at(-1).textContent === 'Pensar melhor') { done = true; bs[RIGHT_KNOT].click() }
  }
}
const title = () => document.querySelector('#card.black h2')?.textContent
async function fresh() { Element.prototype.requestPointerLock = () => {}; // o robô não prende o mouse
  document.querySelector('#card').replaceChildren(); G().begin(true); await settle(null, () => G().night && !G().busy && !document.querySelector('#hud').hidden); await rest(40) }
// Deixa o zumbido correr; o terceiro leva a pessoa até as raízes.
async function buzz() { const g = G(); g.ring.in = .01; await settle(null, () => !g.ring || g.ring.left > 0, 3000); if (g.ring) g.ring.left = .05; await settle(null, () => title() || (!g.ring && !g.busy), 8000) }
async function play(path, expect) {
  await fresh(); const w = G().world, ground = reach(true, path.includes('ponte'))
  for (const n of path) {
    const spot = ACTION_TEXT[n].spot, g = G(); if (g.night.path.includes(n)) continue
    if (n === 'peca' && !g.night.known.includes('esconderijo')) for (let i = 0; i < 6 && !g.night.f.has('acordou'); i++) {
      if (!await goTo('cama', ground)) return `${expect}: não alcancei a cama | ${JSON.stringify([G().target, G().busy, G().ring, G().night.t, title()])}`; let hit = false; g.key('KeyE')
      await settle(() => { if (!hit) hit = click('Descansar meia hora') }, () => hit && !g.busy); if (g.ring) await buzz()
    }
    for (let i = 0; i < 6 && can(n, g.night).start - g.night.t > 60; i++) { // cedo demais: descansa
      if (!await goTo('cama', ground)) return `${expect}: não alcancei a cama | ${JSON.stringify([G().target, G().busy, G().ring, G().night.t, title()])}`; let hit = false; g.key('KeyE')
      await settle(() => { if (!hit) hit = click('Descansar meia hora') }, () => hit && !g.busy); if (g.ring) await buzz()
    }
    if (n === 'gerador') w.setDoor(true)
    if (spot === 'radio' && g.night.path.includes('ines1')) g.key('KeyR')
    else { if (!await goTo(spot, ground)) return `${expect}: não alcancei ${spot} (${n}) | ${JSON.stringify([G().target, G().busy, G().ring, G().night.t, document.querySelector('#hud').hidden, title(), buttons().map(b => b.textContent)])}`; g.key('KeyE') }
    const last = n === path.at(-1), ok = await settle(solver(n), () => title() || (G().night.path.includes(n) && !G().busy))
    if (!ok) return `${expect}: travou em ${n} | botões: ${buttons().map(b => b.textContent)} | fala: ${document.querySelector('#line').textContent}`
    if (G().ring) await buzz(); if (title() && !last && title() !== expect) return `${expect}: acabou antes, em "${title()}" depois de ${n}`
  }
  if (!title()) G().finish()
  await settle(() => { const b = buttons(); if (b.length && !title()) b[0].click() }, title); return title() === expect ? null : `${expect}: deu "${title()}"`
}
export { paths, play }
export async function run(only) {
  const out = window.__noites = { ok: [], falhas: [], fim: false }, saved = localStorage.getItem('ainigmata-3')
  const draw = G().fx.render; G().fx.render = () => {} // sem desenhar: aqui interessa a lógica
  window.setTimeout = (f, ms = 0, ...a) => real(f, ms / 25, ...a)
  try {
    await fresh()
    const ground = reach(true, true), spots = G().world.spots
    out.alcance = Object.keys(spots).filter(id => !ground.some(([x, z]) => Math.hypot(x - spots[id][0], z - spots[id][1]) < spots[id][2] - .1))
    const names = ENDINGS.map(e => e[0]), late = 'Um Ponto, Dois Nomes'; for (const e of [...names.filter(n => n !== late), late]) { if (only && !only.includes(e)) continue; const found = paths(G().night.known); if (!found[e]) { out.falhas.push(e + ': sem caminho'); continue } const r = await play(found[e], e).catch(x => `${e}: ${x.stack}`); r ? out.falhas.push(r) : out.ok.push(e) }
  } finally { window.setTimeout = real; G().fx.render = draw; out.salvo = saved; out.fim = true }
  return out
}

/** As oito mortes, cada uma pelo gesto que a causa. */
export async function deaths() {
  const out = window.__mortes = { ok: [], falhas: [], fim: false }, draw = G().fx.render; G().fx.render = () => {}; window.setTimeout = (f, ms = 0, ...a) => real(f, ms / 25, ...a)
  const at = async (id, times = 1, pick) => { const ground = reach(true, true); for (let i = 0; i < times; i++) { if (!await goTo(id, ground)) throw Error('não alcancei ' + id); G().key('KeyE'); let hit = false; await settle(() => { if (title() || hit || !pick || !buttons().length) return; hit = click(pick) }, () => title() || !G().busy) } }
  const give = (t, ...f) => { G().night = { ...G().night, t, f: new Set([...G().night.f, ...f]) } }
  const cases = {
    frio: async () => { give(75); await at('armadilha', 1, ACTION_TEXT.comida.label) },
    queda: async () => { const g = G(); g.key('KeyF'); const p = g.world.pit ?? [3, -36, 5]; g.pos.set(p[0], 0, p[1] + 1.2); g.face(0); for (let i = 0; i < 90 && !title(); i++) { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); await rest(40); g.skip() } dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })) },
    gas: async () => { give(140, 'estacao', 'calor', 'peca'); G().world.setDoor(true); const ground = reach(true); G().world.setDoor(false); for (let i = 0; i < 2; i++) { await goTo('gerador', ground); G().key('KeyE'); await settle(null, () => title() || !G().busy) } },
    raio: () => at('antena', 2),
    choque: async () => { give(140, 'estacao', 'calor', 'peca', 'energia', 'cancao'); await at('painel', 2) },
    afogar: async () => { give(120, 'forca', 'calor', 'ines1'); await at('canal', 2, 'Nadar assim mesmo') },
    no: async () => { give(10, 'corda', 'forca', 'calor'); const ground = reach(true); await goTo('canal', ground); G().key('KeyE'); let k = 0; await settle(() => { const b = buttons(); if (title() || !b.length) return; if (click(ACTION_TEXT.ponte.label)) return; if (b.at(-1).textContent === 'Pensar melhor' && !k++) b[RIGHT_KNOT ? 0 : 1].click() }, () => title() || !G().busy) },
    beira: async () => { const g = G(); g.pos.set(PIT.x, 0, PIT.z + PIT.rz * 1.45); g.ring = { in: .01 }; await settle(null, () => g.ring?.left > 0, 3000); if (g.ring) g.ring.left = .05 },
  }
  try { for (const id in cases) { await fresh(); try { await cases[id](); await settle(null, title, 9000) } catch (e) { out.falhas.push(id + ': ' + e.message); continue } title() === DEATHS[id].title ? out.ok.push(id) : out.falhas.push(`${id}: ${title()} | ${document.querySelector('#line').textContent}`) } } finally { window.setTimeout = real; G().fx.render = draw; out.fim = true }
  return out
}
