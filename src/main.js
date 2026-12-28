import * as THREE from 'three'
import { buildWorld, height, inland, pit, ST, PONTA } from './world.js'
import { createFx, createRain } from './fx.js'
import { createInput } from './input.js'
import * as snd from './sound.js'
import { LAST, DAWN, COLD, ENDINGS, newNight, clock, can, apply, frozen, endingOf } from './rules.js'
import * as T from './story.js'
import { loadCast } from './cast.js'
import { createPlane } from './plane.js'
import { createCinema } from './cinema.js'

const $ = id => document.getElementById(id), card = $('card'), hud = $('hud'), fade = $('fade'), line = $('line')
const touch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, low = touch || new URLSearchParams(location.search).has('leve')
document.body.classList.toggle('touch', touch)
const SAVE = 'ainigmata-3', empty = { nights: 0, facts: [], endings: [], deaths: [], tape: null }
let save = empty; try { save = { ...empty, ...JSON.parse(localStorage.getItem(SAVE)) } } catch { /* sem armazenamento: o caderno dura só esta sessão */ }
const store = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)) } catch { /* idem */ } }
const learn = (list, x) => { if (!save[list].includes(x)) { save[list].push(x); store() } }

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), powerPreference: 'high-performance' })
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, 1, .08, 900); camera.rotation.order = 'YXZ'; camera.layers.enable(1); scene.add(camera)
let world, fx, rain, ratio = Math.min(devicePixelRatio, low ? 1.1 : 1.5)
function resize() { camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 80 : 68; camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); fx?.size(innerWidth, innerHeight, ratio) }
addEventListener('resize', resize)

// Lanterna: um foco com sombra e desenho de lente
const spot = new THREE.SpotLight(0xfff0d8, 0, 40, .68, 1, 1.2); spot.castShadow = true; spot.shadow.mapSize.setScalar(low ? 512 : 1024); spot.shadow.camera.near = .3; spot.shadow.bias = -.0012; spot.shadow.normalBias = .03; spot.shadow.radius = 3
{ const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);[[0, '#fff'], [.12, '#f6efe2'], [.24, '#c9beab'], [.38, '#9c917e'], [.5, '#7f7565'], [.62, '#5a5247'], [.76, '#352f28'], [.9, '#14110e'], [1, '#000']].forEach(a => g.addColorStop(...a)); x.fillStyle = g; x.fillRect(0, 0, 256, 256); spot.map = new THREE.CanvasTexture(c); spot.map.colorSpace = THREE.SRGBColorSpace }
scene.add(spot, spot.target)
// Perto de uma parede o olho se acostuma: a lanterna baixa em vez de estourar a imagem.
let throwD = 9; const exposure = 1.7
const wall = () => { const dx = aim.x, dz = aim.z; for (let d = .4; d < 9; d += .4) { const x = camera.position.x + dx * d, z = camera.position.z + dz * d; if (camera.position.y + aim.y * d < height(x, z) || world.boxes.some(b => x > b[0] && x < b[1] && z > b[2] && z < b[3])) return d } return 9 }

// ---------- Estado ----------
let night = null, playing = false, busy = false, target = null, lampOn = true, breaker = true, warned = {}, chatter = new Set(), shown = 0, ringAt = [], ring = null, called = false, callT = 0, limitMsg = 0, auto = null, dead = false
let yaw = 0, pitch = 0, aimYaw = 0, aimPitch = 0, pace = 0, flash = 0, nextBolt = 8
const pos = new THREE.Vector3(0, 0, 19), vel = new THREE.Vector2(), has = x => night.f.has(x), wait = ms => new Promise(r => setTimeout(r, ms))
const input = createInput($('view'), $('stick'), { onKey: key, onUnlock: () => { if (playing && !busy && !ring) pause() } })
$('prompt').onclick = () => key('KeyE'); $('lamp').onclick = () => key('KeyF'); $('talk').onclick = () => key('KeyR')

// ---------- Interface ----------
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e }
const btn = (text, fn, main) => { const b = el('button', text, main ? 'main' : ''); b.onclick = fn; return b }
function open(cls, ...nodes) { input.enabled = false; card.className = cls; card.replaceChildren(...nodes); (card.querySelector('.main') ?? card.querySelector('button'))?.focus() }
function row(cls, ...b) { const d = el('div', null, cls); d.append(...b); return d }
function resume() { card.replaceChildren(); hud.hidden = false; playing = true; input.enabled = true; if (!touch) input.lock(); refresh() }
function refresh() { $('goal').textContent = T.goal(night); $('clock').textContent = clock(shown); $('talk').hidden = !night.path.includes('ines1') }
const pick = (cls, head, options) => new Promise(done => open(cls, ...head, row('list', ...options.map((o, i) => btn(o, () => { card.replaceChildren(); done(i) }, i === 0))))).then(i => { if (playing) { input.enabled = true; if (!touch) input.lock() } return i })

let skip = null
const advance = () => { const s = skip; skip = null; s?.() }
card.addEventListener('pointerdown', e => { if (e.target === card) advance() }); $('view').addEventListener('pointerdown', () => { if (skip && performance.now() - lineAt > 350) advance() })
addEventListener('keydown', e => { if (skip && !playing && ['Enter', 'Space', 'KeyE'].includes(e.code) && !e.repeat && !card.querySelector('button')) { e.preventDefault(); advance() } })
let lineAt = 0
async function say(lines) {
  const was = busy; busy = true; capId++; clearTimeout(note.t)
  for (const raw of [].concat(lines)) {
    const [, who, text] = raw.match(/^(?:([INF])\|)?(.*)$/s); line.className = 'on ' + ({ I: 'ines', F: 'fita' }[who] ?? '')
    line.replaceChildren(...text.split(/\*(.+?)\*/).map((s, i) => i % 2 ? el('em', s) : s)); lineAt = performance.now()
    if (who === 'I') snd.crackle(); if (who === 'F') snd.click(); if (/sol, mi, lá, sol, dó|cantarola/.test(text)) snd.hum()
    await new Promise(r => { skip = r; setTimeout(() => { if (skip === r) advance() }, Math.max(2600, 1500 + text.length * 62)) })
  }
  line.className = ''; busy = was
}
const note = text => { if (busy) return; capId++; line.className = 'on'; line.textContent = text; clearTimeout(note.t); note.t = setTimeout(() => { if (!busy) line.className = '' }, 1800 + text.length * 50) }
const black = async (on, s = 1.4) => { fade.style.transitionDuration = s + 's'; fade.style.opacity = on ? 1 : 0; await wait(s * 1000) }

// ---------- Cinema: cenas em primeira pessoa ----------
let doing = false, film = null, cabin = null, cine = null, looked = 0, walked = 0, cast = null, cut = null // film: cenário próprio (cabine); cut: encerra a cena atual
const filmEl = $('film'), acts = $('acts'), held = new Set(), SKIP = Symbol('pular')
addEventListener('keydown', e => { held.add(e.code); if (cut && e.code === 'Escape') cut() }); addEventListener('keyup', e => held.delete(e.code)); addEventListener('blur', () => held.clear()); $('pass').onclick = () => cut?.()
let capId = 0, keepCap = false
/** Legenda que não segura a cena; uma nova substitui a anterior. */
async function caption(lines, keep = false) {
  keepCap = keep; const id = ++capId; for (const raw of [].concat(lines)) { const [, who, text] = raw.match(/^(?:([INF])\|)?(.*)$/s); line.className = 'on ' + ({ I: 'ines', F: 'fita' }[who] ?? ''); line.replaceChildren(...text.split(/\*(.+?)\*/).map((s, i) => i % 2 ? el('em', s) : s)); await wait(Math.max(2400, 1300 + text.length * 58)); if (id !== capId) return } line.className = ''
}
/** Roda uma cena que pode ser pulada: todo hold() rejeita quando a pessoa pula. */
async function roll(scene) {
  let stop; const skipped = new Promise((_, no) => { stop = () => no(SKIP) }); skipped.catch(() => {}); cut = () => { cut = null; stop() }
  const gate = p => Promise.race([p, skipped]), hold = s => gate(wait(s * 1000)); filmEl.hidden = false; filmEl.classList.add('off'); requestAnimationFrame(() => filmEl.classList.remove('off'))
  const button = (k, text) => { const b = el('button'); b.append(el('i'), ...(touch ? [] : [el('b', k)]), el('span', text)); return b }
  try {
    await scene({ hold, say: caption, fade: (on, s) => gate(black(on, s)), move: () => input.move()[1] < -.1 || held.has('KeyW') || held.has('ArrowUp'),
      prompt: (text, s) => gate(new Promise(done => { const b = button('E', text), end = () => { clearInterval(t); acts.replaceChildren(); done() }, t0 = performance.now(), t = setInterval(() => { if (held.has('KeyE') || performance.now() - t0 > s * 1000) end() }, 30); b.onclick = end; acts.replaceChildren(b) })),
      /** Segurar para decidir. Devolve 0, 1, ou 1 se o tempo acabar. */
      choose: (names, s, on) => gate(new Promise(done => {
        const bs = names.map((n, i) => button('Segure ' + 'EQ'[i], touch ? 'Segure: ' + n.toLowerCase() : n)); let down = -1, k = [0, 0], left = s, last = performance.now(); bs.forEach((b, i) => { b.onpointerdown = e => { b.setPointerCapture(e.pointerId); down = i }; b.onpointerup = b.onpointercancel = () => { down = -1 } })
        acts.replaceChildren(...(touch ? bs : [bs[1], bs[0]])); filmEl.classList.add('asking'); const t = setInterval(() => {
          const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; left -= dt; const f = document.activeElement, i = held.has('KeyE') || (held.has('Enter') && f === bs[0]) ? 0 : held.has('KeyQ') || (held.has('Enter') && f === bs[1]) ? 1 : down
          for (const n of [0, 1]) { k[n] = Math.min(1, Math.max(0, k[n] + (n === i ? dt / 1.15 : -dt * 1.6))); bs[n].style.setProperty('--k', k[n]) } on(i, i < 0 ? 0 : k[i]); const won = k.indexOf(1)
          if (won >= 0 || left <= 0) { clearInterval(t); acts.replaceChildren(); filmEl.classList.remove('asking'); done(won >= 0 ? won : 1) }
        }, 33) })) })
    return true
  } catch (e) { if (e !== SKIP) console.error(e); return false } finally { // um defeito na cena nunca pode prender quem joga
    cut = null; acts.replaceChildren(); if (!keepCap) { capId++; line.className = '' } keepCap = false; filmEl.classList.add('off'); setTimeout(() => { if (!cut) filmEl.hidden = true }, 900) }
}

// ---------- Ações ----------
const optionsAt = id => Object.keys(T.ACTION_TEXT).filter(n => T.ACTION_TEXT[n].spot === id).map(n => ({ n, r: can(n, night) }))
const usable = id => optionsAt(id).filter(({ n, r }) => r.ok && r.start - night.t <= 60 && (id !== 'mesa' || breaker || n === 'bilhetes') && (n !== 'peca' || has('acordou') || night.known.includes('esconderijo')))
const lateSwim = () => can('nadar', night).why === 'tarde' && has('forca')
async function use() {
  if (!target || busy) return; busy = true; const id = target
  try {
    if (id === 'porta') { world.setDoor(!world.state.open); snd.step('floor') }
    else if (id === 'chave') { breaker = !breaker; world.setBreaker(!breaker); snd.click(); world.state.power = has('energia') && breaker ? 1 : 0; await say(breaker ? T.SYS.breakerOn : T.SYS.breakerOff) }
    else if (id === 'antena') { if (warned.antena) { await say(T.SYS.antenna2); flash = 1; snd.thunder(0); await die('raio') } else { warned.antena = 1; await say(T.SYS.antennaWarn) } }
    else if (id === 'cama') await rest(id)
    else if (id === 'painel' && has('energia') && breaker && !night.path.includes('tranca1')) { if (warned.choque) await die('choque'); else { warned.choque = 1; await say(T.SYS.shockWarn) } }
    else {
      const list = usable(id), names = list.map(o => T.ACTION_TEXT[o.n].label), extra = []
      if (id === 'fogo' && has('fogo')) extra.push(['Parar um pouco', () => rest(id)])
      if (id === 'canal' && lateSwim()) extra.push(['Nadar assim mesmo', async () => { if (warned.mar) await die('afogar'); else { warned.mar = 1; await say(T.SYS.swimWarn) } }])
      if (id === 'mesa' && has('energia') && !breaker) await say(T.SYS.noPower)
      else if (!list.length && !extra.length) await say(T.SPOTS[id].look?.(night) ?? [])
      else if (list.length === 1 && !extra.length && !LAST.has(list[0].n)) await act(list[0].n)
      else { const i = await pick('modal', [el('p', T.SPOTS[id].label === 'Olhar o canal' ? 'O canal ruge. O que você faz?' : 'O que você faz?')], [...names, ...extra.map(e => e[0]), 'Nada por enquanto']); if (i < names.length) await act(list[i].n); else await extra[i - names.length]?.[1]() }
    }
  } finally { busy = false; if (playing) refresh() }
}
async function rest(id) {
  if (!has('calor')) return say(T.SYS.cold)
  const left = DAWN - night.t, i = await pick('modal', [el('p', `${clock(night.t)}. O que você faz?`)], [...(left > 40 ? ['Descansar meia hora'] : []), 'Esperar aqui até amanhecer', 'Continuar de pé'])
  const k = left > 40 ? i : i + 1
  if (k === 0) { const t0 = night.t; night = { ...night, t: t0 + 30 }; await roll(cine.linger(eyes(), t0, t0 + 30)); cine.end(); shown = night.t; await say(T.SYS.wait(clock(night.t))); after() } else if (k === 1) await finish()
}
async function act(n) {
  const text = T.ACTION_TEXT[n], r = can(n, night)
  if (n === 'gerador' && !world.state.open) { if (!warned.gas) { warned.gas = 1; return say(T.SYS.gasWarn) } world.state.power = 1; return die('gas') }
  if (text.puzzle) { const ok = await PUZZLE[text.puzzle](); if (ok === null) return; if (!ok) return text.puzzle === 'knot' ? die('no') : say(T.SYS.wrong[text.puzzle]) }
  if (r.start > night.t + 5) await say(T.SYS.wait(clock(r.start)))
  const known = night.known; let lines = n === 'peca' && known.includes('esconderijo') ? text.known : text.lines
  if (n === 'estacao') lines = lines.flatMap(l => l === '@TAPE' ? [...T.TAPE, ...(save.tape ? [T.SYS.myTape, ...T.MY_TAPES[save.tape].lines] : [])] : l)
  if (n === 'ines1' && known.includes('cancao')) lines = [...lines, ...T.KNOWN_SONG]
  if (n === 'tx_silencio' || n === 'tx_dela' || n === 'tx_decide') snd.crackle()
  if (n === 'fogueira') world.state.fire = .45
  if (n === 'gerador') setTimeout(() => { world.state.power = 1 }, 3500)
  if (n === 'atravessar') auto = { x: world.bx1 + 1, z: -8 }
  if (n === 'nadar') { hud.hidden = true; await roll(cine.swim(lines, eyes())); fade.style.opacity = 1; cine.end(); hud.hidden = false } else { doing = true; try { await say(lines) } finally { doing = false } }
  night = apply(n, night)
  if (n === 'fogueira') world.state.fire = 1; if (n === 'gerador') world.state.power = breaker ? 1 : 0; if (n === 'ponte') { world.state.bridge = true; setTimeout(() => { world.reshadow = true }, 100) }
  if (n === 'estacao') { learn('facts', 'letra') } if (n === 'comida') learn('facts', 'no')
  if (n === 'ines1') { learn('facts', 'cancao'); world.radio.visible = false } if (n === 'ines2') learn('facts', 'onze'); if (n === 'peca') learn('facts', 'esconderijo'); if (n === 'tranca3') learn('facts', 'segredo')
  if (frozen(night)) return die('frio')
  if (n === 'tx_dela' && can('atravessar', night).ok) return say(T.SYS.landing)
  if (LAST.has(n)) return finish(); after()
}
function after() { // zumbidos marcados pelo relógio da noite
  if (night.t >= DAWN - 1) return finish()
  for (const m of [45, 90]) if (night.t >= m && !ringAt.includes(m)) { ringAt.push(m); ring ??= { in: 9 }; break }
  if (night.t >= 120 && has('estacao') && !has('peca') && !has('acordou') && !night.known.includes('esconderijo') && !ringAt.includes(120)) { ringAt.push(120); ring = { in: 6, last: true } }
}
const PUZZLE = {
  song: () => new Promise(done => {
    let got = []; const msg = el('p', T.SYS.songHint), dots = el('p', '○ ○ ○ ○ ○')
    open('modal', msg, dots, row('row keys', ...snd.NOTES.map((n, i) => btn(n, () => { snd.tone(i); world.pressKey(i); got.push(i); dots.textContent = [0, 1, 2, 3, 4].map(k => k < got.length ? '●' : '○').join(' '); if (got.length === 5) setTimeout(() => close(got.every((x, k) => x === snd.SONG[k])), 550) }))), row('row', btn('Largar', () => close(null))))
    const close = v => { card.replaceChildren(); input.enabled = true; if (!touch) input.lock(); done(v) }
  }),
  clock: () => new Promise(done => {
    let m = 42; const n = el('p', m, 'big'), set = d => { m = (m + d + 60) % 60; n.textContent = m; world.setClock(m); snd.click() }, close = v => { card.replaceChildren(); input.enabled = true; if (!touch) input.lock(); done(v) }
    open('modal', el('p', T.SYS.clockHint), row('row', btn('−5', () => set(-5)), btn('−1', () => set(-1)), n, btn('+1', () => set(1)), btn('+5', () => set(5))), row('row', btn('Soltar o ponteiro aqui', () => close(m === 11), true), btn('Largar', () => close(null))))
  }),
  phrase: () => pick('modal', [el('p', T.SYS.phraseHint)], [...T.PHRASES, 'Não dizer nada']).then(i => i === T.PHRASES.length ? null : i === T.RIGHT_PHRASE),
  knot: () => pick('modal', [el('p', T.SYS.knotHint)], [...T.KNOTS, 'Pensar melhor']).then(i => i === T.KNOTS.length ? null : i === T.RIGHT_KNOT),
}
async function talk() {
  if (busy || !night.path.includes('ines1')) return; busy = true
  try {
    const list = usable('radio').filter(o => o.n !== 'ines1'), c = T.CHATTER.findIndex(([t], i) => !chatter.has(i) && t(night)), chat = c < 0 ? T.CHATTER.length - 1 : c
    const i = list.length ? await pick('modal', [el('p', 'O rádio chia. Ela está ouvindo.')], [...list.map(o => T.ACTION_TEXT[o.n].label), 'Só ouvir', 'Desligar']) : 0
    if (i < list.length) await act(list[i].n); else if (i === list.length) { chatter.add(chat); await say(T.CHATTER[chat][1]) }
  } finally { busy = false; if (playing) refresh() }
}
function key(code) {
  if (ring?.left > 0) { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(code); if (i >= 0) return leave(Object.keys(T.RING.options)[i]) }
  if (skip && ['KeyE', 'Space', 'Enter'].includes(code)) return performance.now() - lineAt > 250 && advance()
  if (!playing) return
  if (code === 'KeyF') { lampOn = !lampOn; snd.click() }
  if (busy) return
  if (code === 'KeyE') use(); if (code === 'KeyR') talk()
}

// ---------- Zumbido ----------
function startRing() {
  ring.left = 15; const box = $('ring'), bar = el('i'); ring.bar = bar; box.hidden = false
  box.replaceChildren(el('p', T.RING.start), bar, ...Object.entries(T.RING.options).map(([k, [label]], i) => btn(touch ? label : `${i + 1}. ${label}`, () => leave(k))))
}
function leave(k) { if (!ring || ring.choice) return; ring.choice = k; if (k === 'lanterna') lampOn = true; $('ring').hidden = true; ring.left = Math.min(ring.left, 3) }
async function blackout() {
  const r = ring; ring.left = 0; $('ring').hidden = true; busy = true; input.enabled = false
  if (pit(pos.x, pos.z) < 1.7 || (pos.z < -72 && inland(pos.x, pos.z) < 5)) { ring = null; return die('beira') }
  await black(true, .5); await wait(1200)
  if (r.last) { pos.set(-9, 0, -71.4); yaw = aimYaw = 0; pitch = -.75; night.f.add('acordou'); lampOn = true } else { yaw += 2.2; if (r.choice === 'lanterna') lampOn = true; else if (r.choice !== 'deitar') lampOn = false }
  ring = null; vel.set(0, 0); black(false, 1.6); await say(r.last ? T.RING.second : r.choice ? T.RING.options[r.choice][1] : 'Você está de pé, olhando para outro lado. A lanterna, apagada. Quanto tempo faz?')
  busy = false; input.enabled = true; if (!touch) input.lock(); refresh()
}

// ---------- Começos e fins ----------
function pause() { playing = false; hud.hidden = true; open('modal', el('p', 'Pausa.'), help(), ...notebook(), row('row', btn('Continuar', resume, true), btn('Largar esta noite', title))) }
const help = () => el('p', touch ? 'Polegar esquerdo anda, polegar direito olha.' : 'WASD anda, Shift corre, mouse olha, E usa, F lanterna, R rádio.', 'dim')
function notebook() { if (!save.nights) return []; const ul = el('ul'); save.facts.forEach(f => ul.append(el('li', T.FACTS[f]))); return [el('p', `Caderno: ${save.endings.length} de ${ENDINGS.length} finais, ${save.deaths.length} de ${Object.keys(T.DEATHS).length} mortes.`), ul] }
function title() {
  playing = false; night = null; ring = null; $('ring').hidden = true; hud.hidden = true; line.className = ''; reset(); fade.style.transitionDuration = '1.6s'; fade.style.opacity = 0
  const more = el('details'); more.append(el('summary', save.nights ? 'Caderno e controles' : 'Controles'), help(), ...notebook()); const go = () => { snd.startSound(); save.nights ? begin() : plane() }
  const foot = row('foot', el('p', T.PLANE.hook), row('row', btn(save.nights ? 'Acordar de novo' : 'Embarcar', go, true), ...(save.nights ? [btn('Rever a queda', () => { snd.startSound(); plane() })] : [])))
  if (save.nights) { pos.set(8, 0, 15.5); yaw = -1.3; pitch = .02; cine.attract() } else { showCabin(); cabin.attract() }
  open('title', more, el('h1', 'Ainigmata'), foot)
}
const eyes = () => ({ p: camera.position.clone(), yaw, pitch })
const showCabin = () => { cine.end(); film = cabin; cabin.scene.environment = scene.environment; world.torch.visible = false; fx.use(cabin.scene, cabin.lights) }
async function plane() {
  card.replaceChildren(); if (film !== cabin) { fade.style.transitionDuration = '0s'; fade.style.opacity = 1; showCabin(); cabin.attract(); setTimeout(() => black(false, 1.2), 60) }
  input.enabled = true; if (!touch) input.lock(); await roll(cabin.play); fade.style.transitionDuration = '.3s'; fade.style.opacity = 1; await wait(320); cabin.end(); film = null; fx.use(); await begin()
}
function reset() { if (!world) return; Object.assign(world.state, { fire: .12, power: 0, bridge: false }); world.setDoor(false); world.setBreaker(false); world.setClock(42); world.radio.visible = true; world.tide = 0; shown = 0; lampOn = true; breaker = true; warned = {}; chatter = new Set(); ringAt = []; ring = null; auto = null; called = false; callT = 0; dead = false; busy = false }
async function begin(again = save.nights > 0) {
  reset(); night = newNight(save.facts.filter(f => ['esconderijo', 'cancao', 'onze', 'segredo'].includes(f))); save.nights++; store()
  if (film) { cabin.end(); film = null; fx.use() }
  pos.set(5.6, world.floorAt(5.6, 20.4), 20.4); yaw = aimYaw = -.35; pitch = aimPitch = -.02; vel.set(0, 0); fade.style.opacity = 1; card.replaceChildren(); busy = true; resume(); hud.hidden = true; looked = walked = 0
  caption(again ? T.WAKE.again : T.WAKE.first, true); await roll(cine.wake(5.6, 20.4, pos.y, yaw)); cine.end(); fx.cut(); fade.style.transitionDuration = '.3s'; fade.style.opacity = 0
  callT = -4; hud.hidden = false; busy = false; refresh()
}
const dark = () => { fade.style.transitionDuration = '.2s'; fade.style.opacity = 1; cine.end() }
async function die(id) {
  if (dead) return; dead = true; const d = T.DEATHS[id]; playing = false; input.enabled = false; hud.hidden = true; ring = null; $('ring').hidden = true; learn('deaths', id)
  capId++; line.className = ''; if (await roll(cine.deaths[id](d.lines, eyes()))) await roll(cine.lonely(T.AFTER_DEATH)); dark(); world.state.power = 0
  open('black', el('h2', d.title), el('p', d.lesson), el('p', `Mortes: ${save.deaths.length} de ${Object.keys(T.DEATHS).length}. O caderno guarda o que você aprendeu.`, 'dim'), row('row', btn('Acordar na praia', () => begin(true), true), btn('Tela inicial', title)))
}
async function finish() {
  if (dead) return; dead = true; night.t = Math.max(night.t, DAWN); const name = endingOf(night); if (!name) { dead = false; return die('frio') }
  const e = T.ENDING_TEXT[name], isNew = !save.endings.includes(name); playing = false; input.enabled = false; hud.hidden = true; ring = null; $('ring').hidden = true; learn('endings', name); capId++; line.className = ''
  await wait(900); await black(true, 1.1); await roll(cine.endings[name](e.lines, eyes())); dark()
  const path = night.path.map(n => T.ACTION_TEXT[n].label.toLowerCase()).join(', '), last = () => open('black', el('h2', name), el('p', `Sua noite: ${path}.`), el('p', `${isNew ? 'Final novo. ' : ''}${save.endings.length} de ${ENDINGS.length} finais. ${save.endings.length < ENDINGS.length ? 'A primeira coisa que você faz ao acordar muda o que ainda pode acontecer.' : 'Você leu a noite inteira.'}`, 'dim'), row('row', btn('Acordar na praia', () => begin(true), true), btn('Tela inicial', title)))
  if (!e.record) return last()
  const keys = Object.keys(T.MY_TAPES), i = await pick('black', [el('p', 'O apito começa. Há uma fita na sua mão, e tempo para uma frase. O que você deixa para quem vai acordar?')], keys.map(k => T.MY_TAPES[k].label)); save.tape = keys[i]; store(); last()
}

// ---------- Movimento ----------
const solidAt = (x, z) => world.boxes.some(b => x > b[0] - .34 && x < b[1] + .34 && z > b[2] - .34 && z < b[3] + .34)
function walk(dt) {
  const [lx, ly] = input.look(); looked += Math.abs(lx) + Math.abs(ly); yaw -= lx * .0021; pitch = THREE.MathUtils.clamp(pitch - ly * .0021, -1.3, 1.3)
  if (auto) { const dx = auto.x - pos.x, dz = auto.z - pos.z, d = Math.hypot(dx, dz); if (d > .3) { pos.x += dx / d * 1.7 * dt; pos.z += dz / d * 1.7 * dt; pace += 1.7 * dt * .62 } return }
  let [mx, mz] = busy ? [0, 0] : input.move(); const l = Math.max(1, Math.hypot(mx, mz)); mx /= l; mz /= l
  const y0 = world.floorAt(pos.x, pos.z), wet = y0 < world.tide, speed = (input.run() ? 5 : 2.7) * (wet ? .55 : 1), s = Math.sin(yaw), c = Math.cos(yaw), k = 1 - Math.exp(-dt * 9)
  vel.x += ((mx * c + mz * s) * speed - vel.x) * k; vel.y += ((mz * c - mx * s) * speed - vel.y) * k
  const ok = (x, z) => { const y = world.floorAt(x, z), r = pit(x, z)
    if (y < world.tide - .75) { tell(T.SYS.deep); return false }
    if (r < .92) { if (lampOn) { tell(T.SYS.darkPit); return false } if (r < .75 && !dead) { snd.step('leaf'); die('queda') } return true }
    if (z < -74 && height(x, z) < 2.5) return false
    if (world.state.bridge && x > world.bx0 + 5 && Math.abs(z + 8) < 1.2 && pos.x < PONTA.x - 8) { tell(T.SYS.bridge); return false }
    return !solidAt(x, z) }
  if (ok(pos.x + vel.x * dt, pos.z)) pos.x += vel.x * dt; else vel.x = 0
  if (ok(pos.x, pos.z + vel.y * dt)) pos.z += vel.y * dt; else vel.y = 0
  for (const [x, z, r] of world.solids) { const dx = pos.x - x, dz = pos.z - z, d = Math.hypot(dx, dz), m = r + .28; if (d < m && d > .001) { pos.x = x + dx / d * m; pos.z = z + dz / d * m } }
  const v = vel.length(); walked += v * dt; const before = Math.floor(pace * 2); pace += v * dt * .31; if (Math.floor(pace * 2) !== before && v > .5) snd.step(world.inside(pos.x, pos.z) ? 'floor' : world.state.bridge && pos.x > world.bx0 ? 'wood' : inland(pos.x, pos.z) > 12 ? 'leaf' : 'wet')
}
const tell = lines => { if (performance.now() - limitMsg < 7000 || busy) return; limitMsg = performance.now(); note([].concat(lines).at(-1).replace(/^\w\|/, '')) }
function findTarget() {
  let best = null, score = .78; const fx = -Math.sin(yaw), fz = -Math.cos(yaw), indoors = world.inside(pos.x, pos.z)
  for (const id in world.spots) {
    const [x, z, r] = world.spots[id]; if (id === 'radio' && night.path.includes('ines1')) continue; if (id === 'cova' && !has('estacao') && !has('acordou')) continue
    if (id !== 'porta' && world.inside(x, z) !== indoors) continue
    const dx = x - pos.x, dz = z - pos.z, d = Math.hypot(dx, dz); if (d > r) continue; const s = (d < .7 ? .85 : (dx * fx + dz * fz) / d) - d * .02; if (s > score) { score = s; best = id }
  }
  return best
}
function label(id) { if (id === 'porta') return world.state.open ? 'Fechar a porta' : 'Abrir a porta'; if (id === 'chave') return breaker ? 'Desligar a chave geral' : 'Ligar a chave geral'; if (id === 'painel' && has('energia') && breaker && !night.path.includes('tranca1')) return 'Mexer no painel'; const u = usable(id); return u.length === 1 && !LAST.has(u[0].n) ? T.ACTION_TEXT[u[0].n].label : u.length ? 'Decidir' : T.SPOTS[id].label }

// ---------- Quadro ----------
const timer = new THREE.Timer(); timer.connect(document); let slow = 0, soft = 0, frames = 0, spent = 0
const aim = new THREE.Vector3(), eul = new THREE.Euler(0, 0, 0, 'YXZ')
function frame(now) {
  timer.update(now); const real = timer.getDelta(), dt = Math.min(real, .05), t = timer.getElapsed()
  if (night) { shown += (night.t - shown) * (1 - Math.exp(-dt * .9)); if (Math.abs(night.t - shown) < .2) shown = night.t; if (playing) $('clock').textContent = clock(shown) }
  const S = cine.S.on ? cine.S : null, X = S?.set ?? {}
  if (playing) {
    if (!S) walk(dt); target = busy ? null : findTarget(); const p = $('prompt'), l = target && !ring?.left ? label(target) : null; p.hidden = !l
    if (l && p.dataset.l !== l) { p.dataset.l = l; p.replaceChildren(...(touch ? [] : [el('b', 'E')]), l) }
    if (!called && !busy && !(ring?.left > 0) && (callT += dt) > 14 && !night.path.includes('ines1')) { called = true; busy = true; say(T.WAKE.call).then(() => { busy = false }) }
    if (ring && !busy) { if (ring.left > 0) { ring.left -= dt; ring.bar.style.transform = `scaleX(${Math.max(0, ring.left / 15)})`; if (ring.left <= 0) blackout() } else if ((ring.in -= dt) <= 0) startRing() }
    hint()
  } else if (!night) yaw = -1.3 + Math.sin(t * .06) * .22
  if (film) { film.update(t, dt, camera, input.look()); const a = fx.a, b = film.beam; a.fogC.value.copy(film.fog); a.fogD.value = film.fogD; a.flash.value = film.flash; fx.g.exposure.value = film.exposure; fx.g.ring.value = film.ring; fx.g.dawn.value = 0; fx.g.cold.value = film.cold; if (b) { spot.position.copy(b.p); spot.target.position.copy(b.p).add(b.d) } fx.render(t, dt, spot, b?.on ?? 0); snd.ambience(t, film.sound); return tick(real) }
  const m = X.m ?? (night ? shown : 0), dawn = X.dawn ?? THREE.MathUtils.smoothstep(m, 185, 250), storm = X.storm ?? 1 - THREE.MathUtils.smoothstep(m, 150, 240), at = S ? S.p : pos, ringing = ring?.left > 0 ? Math.min(1, (15 - ring.left) / 4) : 0, indoors = world.inside(at.x, at.z) && at.y < ST.y + 3.2
  world.tide = X.tide ?? m / DAWN * .5
  nextBolt -= dt; if (nextBolt < 0 && storm > .2) { const near = Math.random(); flash = calm ? .35 : .55 + (1 - near) * .45; nextBolt = 7 + Math.random() * 16; setTimeout(() => snd.thunder(near), 250 + near * 2600) }
  const fl = X.flash ?? flash * (flash > .3 && !calm ? .55 + .45 * Math.sin(t * 60) : 1); flash *= Math.exp(-dt * 4.2)
  const eye = world.floorAt(pos.x, pos.z), bob = calm ? 0 : Math.sin(pace * Math.PI * 4) * .022; pos.y += (eye - pos.y) * Math.min(1, dt * 12)
  camera.position.set(pos.x + (calm ? 0 : Math.cos(pace * Math.PI * 2) * .012 * Math.cos(yaw)), pos.y + (ring === null && has2('acordou') && !night.path.includes('peca') && Math.hypot(pos.x + 9, pos.z + 71.4) < .4 ? 1.05 : 1.62) + bob, pos.z); camera.rotation.set(pitch, yaw, ringing * Math.sin(t * 1.3) * .03)
  if (!S) cine.gesture(doing && playing, t, dt)
  if (S) { cine.update(t, dt); aimYaw = S.yaw; aimPitch = S.pitch }
  const k = S ? 0 : 1 - Math.exp(-dt * 13); aimYaw += (yaw - aimYaw) * k; aimPitch += (pitch - aimPitch) * k
  eul.set(aimPitch - .02 + bob * .4, aimYaw + .015, 0); aim.set(0, 0, -1).applyEuler(eul); spot.position.set(.17, -.16, -.56).applyEuler(eul).add(camera.position); spot.target.position.copy(spot.position).addScaledVector(aim, 10); spot.target.updateMatrixWorld()
  const B = S?.beam, lit = S ? S.torch : lampOn && night ? 1 : 0, flick = lit * (ringing ? .7 + .3 * Math.sin(t * 33) : 1); throwD += (Math.min(9, wall()) - throwD) * Math.min(1, dt * 6); world.bounce = indoors ? flick : 0; spot.intensity = (indoors ? 120 : 190) * flick * Math.min(1, .16 + throwD / 9)
  if (B) { spot.position.copy(B.p); aim.copy(B.d); spot.target.position.copy(B.p).addScaledVector(aim, 10); spot.target.updateMatrixWorld(); spot.intensity = 1500 * B.on; spot.distance = 90 } else spot.distance = 40
  const glow = B ? B.on : flick; world.torch.visible = !!lit && !B && (playing || !!S); world.torch.position.set(.25, -.27 + bob * .5, -.4); world.torch.rotation.set((S ? 0 : aimPitch - pitch) * .6 + .04, (S ? 0 : aimYaw - yaw) * .6 + Math.PI + .1, 0)
  world.seaU.light.value.copy(spot.position); world.seaU.lightDir.value.copy(aim); world.seaU.lightOn.value = glow; world.wetness.value = .25 + storm * .75
  spot.shadow.autoUpdate = glow > 0 || !spot.shadow.map
  world.update(t, dt, camera, dawn, fl, indoors)
  rain.time.value = t; rain.amount.value = storm; rain.flash.value = fl; rain.spotP.value.copy(spot.position); rain.spotD.value.copy(aim); rain.on.value = glow
  const a = fx.a; fx.g.exposure.value = exposure + dawn * .5 + (X.lift ?? 0); a.fogC.value.setRGB(.016 + dawn * .34, .028 + dawn * .24, .042 + dawn * .2); if (X.fog) a.fogC.value.setRGB(...X.fog); a.fogD.value = X.fogD ?? (indoors ? .012 : THREE.MathUtils.lerp(.02, .0095, dawn)); a.flash.value = fl; fx.g.ring.value += (Math.max(ringing, X.ring ?? 0) - fx.g.ring.value) * Math.min(1, dt * 3); fx.g.dawn.value = dawn; fx.g.cold.value = X.cold ?? (night && !has('calor') ? THREE.MathUtils.smoothstep(m, 40, COLD) * .8 : 0)
  fx.render(t, dt, spot, glow)
  snd.ambience(t, { sea: Math.max(0, inland(at.x, at.z)), rain: storm, indoors, fire: world.state.fire > .3 ? Math.max(0, 1 - Math.hypot(at.x - 15, at.z - 8) / 9) : 0, motor: world.state.power * Math.max(.04, 1 - Math.hypot(at.x - ST.x - 7, at.z - ST.z + 2.5) / 22), ring: ringing, wind: .3 + storm * .7, ...S?.sound })
  tick(real)
}
function tick(real) { // máquina lenta: baixa a resolução em vez de engasgar. Um tranco isolado não conta.
  if (real > .4 || document.visibilityState !== 'visible') return
  spent += real; if (++frames >= 90 || spent > 1.3 && frames > 8) { const f = frames / spent; soft = f < 54 ? soft + 1 : 0
    if (f < 40 && ratio > .5 && slow++ < 6) { ratio = Math.max(.5, ratio * Math.max(.62, Math.sqrt(f / 58))); resize() } else if (soft > 1 && ratio > .8) { soft = 0; ratio = Math.max(.8, ratio * .88); resize() } if (stats) stats.fps = f; frames = spent = 0 }
}
/** O mínimo para começar a jogar; some quando a pessoa já olhou e andou. */
function hint() { const h = $('hint'), free = !touch && !document.pointerLockElement && looked < 260, text = busy ? '' : touch ? looked < 120 ? 'Deslize do lado direito para olhar' : walked < 2 ? 'Deslize do lado esquerdo para andar' : '' : free ? 'Clique e mova o mouse para olhar' : walked < 2 ? 'W A S D para andar' : ''; if (h.textContent !== text) h.textContent = text }
/** Compila e manda para a placa tudo o que vai aparecer, atrás da tela de abertura. Sem isso, o primeiro quadro na praia trava. */
async function warm() {
  const seen = new Set(), load = s => s.traverse(o => { for (const m of [].concat(o.material ?? [])) if (!seen.has(m)) { seen.add(m); for (const v of [...Object.values(m), ...Object.values(m.uniforms ?? {}).map(u => u?.value)]) if (v?.isTexture && v.image && !v.isRenderTargetTexture && !seen.has(v)) { seen.add(v); renderer.initTexture(v) } } })
  showCabin(); await cabin.warm(renderer, camera); load(cabin.scene); cabin.attract(); film = null; fx.use()
  cine.all.forEach(o => { o.visible = true }); world.reshadow = true; world.torch.visible = true; pos.set(5.6, 0, 20.4); night = newNight([]); spot.intensity = 100; await renderer.compileAsync(scene, camera); load(scene)
  for (const y of [0, 2, 4]) { yaw = aimYaw = y; world.reshadow = true; frame(performance.now()); await wait(0) } cine.end(); night = null
}
const has2 = x => night?.f.has(x); let stats = null

open('title', el('i'), el('h1', 'Ainigmata'), row('foot', el('p', 'Abrindo as portas do voo…')))
try {
  [world, cast] = await Promise.all([buildWorld(scene, { low, renderer }), loadCast()]); cabin = createPlane({ cast, environment: scene.environment, low, calm }); cine = createCinema({ scene, camera, cast, calm, world, low, cut: () => fx?.cut(), stage: f => { if (!fx || (film ?? null) === f || film === cabin) return; film = f; if (f) { f.scene.environment = scene.environment; fx.use(f.scene, f.lights) } else fx.use() } }); scene.traverse(o => { if (o.isLight) o.layers.enableAll() }); world.spot = spot
  rain = createRain(scene, low, [new THREE.Vector4(ST.x - 4.9, ST.x + 9, ST.z - 3.9, ST.z + 3.9), new THREE.Vector4(16.6, 20.6, 4, 7.3)])
  fx = createFx(renderer, scene, camera, world.lights, low); resize(); await warm(); title(); renderer.setAnimationLoop(frame); setTimeout(() => cine.sets.forEach(s => { s.scene.environment = scene.environment; renderer.compileAsync(s.scene, camera) }), 2500)
  if (import.meta.env.DEV) { stats = {}; window.__game = { pos, renderer, world, fx, spot, stats, scene, camera, act, use, key, die, finish, get night() { return night }, set night(v) { night = v }, get target() { return target }, get busy() { return busy }, get ring() { return ring }, set ring(v) { ring = v }, face(y, p = 0) { yaw = aimYaw = y; pitch = aimPitch = p }, skip() { advance(); cut?.() }, begin, plane, cabin, cine, get film() { return film }, set film(v) { film = v }, held, bolt() { flash = 1 }, async cena(k, n) { const from = eyes(), f = k === 'm' ? cine.deaths[n](T.DEATHS[n].lines, from) : k === 'f' ? cine.endings[n](T.ENDING_TEXT[n].lines, from) : k === 'l' ? cine.lonely(T.AFTER_DEATH) : cine.swim(T.ACTION_TEXT.nadar.lines, from); const ok = await roll(f); cine.end(); return ok } } }
} catch (e) { console.error(e); open('', el('h1', 'Ainigmata'), el('p', 'A ilha não carregou. Recarregue a página ou tente outro navegador.')) }
if (import.meta.env.DEV) window.__frame = () => frame(performance.now())
if (import.meta.env.DEV) window.__perf = (n = 12) => { const gl = renderer.getContext(), px = new Uint8Array(4), G = window.__game, go = () => { const a = performance.now(); for (let i = 0; i < n; i++) frame(performance.now()); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return +((performance.now() - a) / n).toFixed(1) }
  go(); const r = { tudo: go() }, off = (k, set, back) => { set(); go(); r['sem ' + k] = go(); back() }
  off('mar', () => { world.sea.scale.setScalar(.0001) }, () => { world.sea.scale.setScalar(1) }); off('sombra lanterna', () => { spot.castShadow = false }, () => { spot.castShadow = true }); off('luzes', () => world.lights.forEach(l => { l.visible = false }), () => world.lights.forEach(l => { l.visible = true }))
  renderer.info.autoReset = false; renderer.info.reset(); frame(performance.now()); r.info = { ...renderer.info.render }; renderer.info.autoReset = true; return JSON.stringify(r) }
if (import.meta.env.DEV) window.__see = async (x, z, y, p = 0, t) => { const G = window.__game; if (!G.night) { G.begin(true); await wait(900) } for (let i = 0; i < 12; i++) { G.skip(); await wait(60) } if (t != null) { night = { ...night, t }; shown = t } pos.set(x, world.floorAt(x, z), z); G.face(y, p); fade.style.opacity = 0; fade.style.transitionDuration = '0s'; await wait(1300); return JSON.stringify([stats.fps, ratio]) }

if (import.meta.env.DEV) { // relógio falso: corre uma cena em passos fixos, para assistir quadro a quadro
  let T0 = 0, q = [], on = false; const real = window.setTimeout.bind(window)
  const fake = () => { on = true; T0 = performance.now(); timer.getDelta = () => .0166 * (window.__passo ?? 1); timer.getElapsed = () => T0 / 1000; renderer.setAnimationLoop(null); let id = 1e6; window.setTimeout = (f, ms = 0) => { q.push({ at: T0 + (ms || 0), f, id: ++id }); return id }; window.setInterval = (f, ms) => { q.push({ at: T0 + ms, f, id: ++id, ms }); return id }; window.clearInterval = window.clearTimeout = n => { q = q.filter(e => e.id !== n) }; performance.now = () => T0 }
  window.__film = async (s, start) => { if (!on) fake(); start?.(); const end = T0 + s * 1000
    while (T0 < end) { T0 += 16.6 * (window.__passo ?? 1); frame(T0); let due; while ((due = q.filter(e => e.at <= T0).sort((a, b) => a.at - b.at)[0])) { if (due.ms) due.at += due.ms; else q = q.filter(e => e !== due); due.f(); await null } await null; await null; await null } return +(T0 / 1000).toFixed(1) }
}
