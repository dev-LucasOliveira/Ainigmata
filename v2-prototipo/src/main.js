import * as THREE from 'three';
import { buildWorld, height, pathX } from './world.js';
import { createInput } from './input.js';
import { startSound, step, ambience } from './sound.js';
import { TEXT, CODE } from './story.js';

const $ = id => document.getElementById(id), card = $('card'), hud = $('hud'), fade = $('fade');
let lang = navigator.language.startsWith('pt') ? 'pt' : 'en', T = TEXT[lang];
const isTouch = matchMedia('(pointer: coarse)').matches;

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, .1, 600); camera.rotation.order = 'YXZ';
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 82 : 70; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

let world, state, target = null, night = 0, nightGoal = 0, lineTimer, pace = 0;
const pos = new THREE.Vector3(), vel = new THREE.Vector2(); let yaw = 0, pitch = 0;
const input = createInput($('view'), $('stick'), { onUse: use, onUnlock: pause });
$('prompt').addEventListener('click', use);

// ---------- Interface ----------
function show(parts, buttons, modal) {
  card.replaceChildren(); card.className = modal ? 'modal' : '';
  for (const [tag, text, cls] of parts) { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; card.append(e); }
  const row = document.createElement('div'); row.className = 'row';
  buttons.forEach(([text, fn, main]) => { const b = document.createElement('button'); b.textContent = text; b.onclick = fn; if (main) b.className = 'main'; row.append(b); });
  card.append(row); row.querySelector('button')?.focus();
}
function say(text) { $('line').textContent = text; $('line').classList.add('on'); clearTimeout(lineTimer); lineTimer = setTimeout(() => $('line').classList.remove('on'), 2500 + text.length * 55); }
function goal() {
  const g = T.goals; $('goal').textContent = state.lighter ? (state.wood < 3 ? g.wood(state.wood) : g.light) : state.sawCase ? g.open : g.explore;
}
function play(on) { state.playing = on; input.enabled = on; hud.hidden = !on; if (on) { card.replaceChildren(); if (!isTouch) input.lock(); goal(); } }
function pause() { if (!state?.playing) return; play(false); show([['p', T.paused], ['p', isTouch ? T.touch : T.controls, 'dim']], [[T.resume, () => play(true), true]], true); }

function title() {
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  show([['h1', 'Ainigmata'], ['p', T.tagline], ['p', isTouch ? T.touch : T.controls, 'dim']],
    [[T.play, () => { startSound(); intro(0); }, true], [T.other, () => { lang = lang === 'pt' ? 'en' : 'pt'; T = TEXT[lang]; title(); }]]);
}
function intro(i) {
  fade.style.opacity = 1;
  if (i < T.intro.length) return show([['p', T.intro[i]]], [[T.next, () => intro(i + 1), true]]);
  begin();
}
function begin() {
  state = { playing: false, wood: 0, lighter: false, sawCase: false, talked: {} };
  world.reset(); night = nightGoal = 0; pos.set(3, 0, 14); yaw = .35; pitch = -.02; vel.set(0, 0);
  play(true); fade.style.opacity = 0; say(T.wake);
}
async function ending(which) {
  play(false); hud.hidden = true;
  if (which === 'fire') { world.lightFire(); nightGoal = 1; await new Promise(r => setTimeout(r, 5500)); }
  fade.style.opacity = which === 'fire' ? .45 : 1;
  const [a, b] = which === 'fire' ? T.endFire : T.endForest;
  if (which === 'fire') ['person_a', 'person_b', 'person_c', 'person_d'].forEach(k => { world.things[k].visible = false; });
  show([['p', a]], [[T.next, () => show([['p', b], ['p', which === 'fire' ? T.tbcFire : T.tbcForest, 'dim']], [[T.again, begin, true]]), true]]);
}
function openSuitcase() {
  if (state.lighter) return say(T.empty);
  state.sawCase = true; play(false);
  show([['p', T.suitcase], ['p', T.riddle]], [[T.tryCode, attempt, true], [T.close, () => play(true)]], true);
  const box = document.createElement('input'); box.inputMode = 'numeric'; box.maxLength = 3; box.autocomplete = 'off'; box.setAttribute('aria-label', T.code);
  const msg = document.createElement('p'); msg.className = 'dim'; msg.setAttribute('role', 'status');
  card.lastChild.before(box, msg); box.focus();
  box.onkeydown = e => { if (e.key === 'Enter') attempt(); if (e.key === 'Escape') play(true); };
  function attempt() { if (box.value === CODE) { state.lighter = true; play(true); say(T.opened); } else { msg.textContent = T.wrong; box.select(); } }
}

// ---------- Interações: [raio, rótulo, ação] ----------
const ACTIONS = {
  suitcase: [2.4, () => T.act.suitcase, openSuitcase],
  chute: [3.6, () => T.act.chute, () => say(T.chute)],
  tail: [5.5, () => T.act.tail, () => say(T.tail)],
  fire: [3.2, () => state.lighter && state.wood >= 3 ? T.act.light : T.act.fire, () => state.lighter && state.wood >= 3 ? ending('fire') : say(state.lighter ? T.needWood : state.wood >= 3 ? T.needLighter : T.coldFire)],
};
for (const k of 'abcd') ACTIONS['person_' + k] = [2.6, () => T.act.talk, () => { const id = 'person_' + k, n = state.talked[id] ?? 0; say(T.people[id][n]); state.talked[id] = Math.min(n + 1, 1); }];
for (let i = 0; i < 4; i++) ACTIONS['wood' + i] = [2.2, () => T.act.wood, () => { state.wood++; world.things['wood' + i].visible = false; say(T.gotWood); goal(); }];

function findTarget() {
  let best = null, score = .72; const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const test = (id, x, z, r) => {
    const dx = x - pos.x, dz = z - pos.z, d = Math.hypot(dx, dz); if (d > r) return;
    const s = d < .5 ? .8 : (dx * fx + dz * fz) / d; if (s > score) { score = s; best = id; }
  };
  for (const id in ACTIONS) { const o = world.things[id]; if (o.visible) test(id, o.position.x, o.position.z, ACTIONS[id][0]); }
  if (!best && Math.abs(pos.x - pathX(pos.z)) < 1.4 && pos.z < 15 && pitch < -.3) best = 'prints';
  return best;
}
function use() { if (!state?.playing || !target) return; if (target === 'prints') say(T.prints); else ACTIONS[target][2](); }

// ---------- Movimento ----------
function walk(dt) {
  const [lx, ly] = input.look(); yaw -= lx * .0022; pitch = THREE.MathUtils.clamp(pitch - ly * .0022, -1.35, 1.35);
  let [mx, mz] = input.move(); const l = Math.max(1, Math.hypot(mx, mz)); mx /= l; mz /= l;
  const speed = (input.run() ? 5.6 : 3.1) * (height(pos.x, pos.z) < 0 ? .55 : 1), s = Math.sin(yaw), c = Math.cos(yaw), k = 1 - Math.exp(-dt * 11);
  vel.x += ((mx * c + mz * s) * speed - vel.x) * k; vel.y += ((mz * c - mx * s) * speed - vel.y) * k;
  // A água funda é o limite da ilha; cada eixo é testado à parte para deslizar pela borda
  if (height(pos.x + vel.x * dt, pos.z) > -.6) pos.x += vel.x * dt;
  if (height(pos.x, pos.z + vel.y * dt) > -.6) pos.z += vel.y * dt;
  for (const [x, z, r] of world.solids) { const dx = pos.x - x, dz = pos.z - z, d = Math.hypot(dx, dz), m = r + .3; if (d < m && d > .001) { pos.x = x + dx / d * m; pos.z = z + dz / d * m; } }
  const v = vel.length(), before = Math.floor(pace); pace += v * dt * .62; if (Math.floor(pace) !== before && v > .5) step(height(pos.x, pos.z) < .25);
  if (pos.z < -46) ending('forest');
}

const clock = new THREE.Timer(); clock.connect(document);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame(now) {
  clock.update(now); const dt = Math.min(clock.getDelta(), .05), t = clock.getElapsed();
  if (state?.playing) {
    walk(dt); target = state.playing ? findTarget() : null;
    const label = target && (target === 'prints' ? T.act.prints : ACTIONS[target][1]()), p = $('prompt');
    p.hidden = !label;
    if (label && p.dataset.label !== label) { p.dataset.label = label; p.replaceChildren(); if (!isTouch) { const b = document.createElement('b'); b.textContent = 'E'; p.append(b); } p.append(label); }
  } else if (!state) yaw = .35 + Math.sin(t * .05) * .25;
  night += (nightGoal - night) * (1 - Math.exp(-dt * .5));
  camera.position.set(pos.x, Math.max(height(pos.x, pos.z), -.5) + 1.65 + (calm ? 0 : Math.sin(pace * Math.PI * 2) * .025), pos.z); camera.rotation.set(pitch, yaw, 0);
  world.update(t, night, camera.position); ambience(t, 20 - pos.z, nightGoal === 1);
  renderer.render(scene, camera);
}

show([['h1', 'Ainigmata'], ['p', T.loading]], []);
try {
  world = await buildWorld(scene); pos.set(3, 0, 14);
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; // sol parado: calcula a sombra uma vez
  title(); fade.style.opacity = 0; renderer.setAnimationLoop(frame);
  if (import.meta.env.DEV) window.__game = { pos, renderer, get state() { return state; }, get target() { return target; }, face(y, p = 0) { yaw = y; pitch = p; } };
} catch (e) { console.error(e); show([['h1', 'Ainigmata'], ['p', T.failed]], []); }
