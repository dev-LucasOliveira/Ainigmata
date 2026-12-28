// Som todo sintetizado, sem arquivos: mar, chuva, vento, fogo, trovão, rádio, gerador, zumbido e notas.
let ctx, noise, out, muffle, wet, dropAt = 0, foot = 1; const g = {}
export const NOTES = ['dó', 'ré', 'mi', 'fá', 'sol', 'lá', 'si'], FREQ = [261.6, 293.7, 329.6, 349.2, 392, 440, 493.9]
export function startSound() {
  if (ctx) return ctx.resume()
  ctx = new AudioContext(); out = ctx.createGain(); const press = ctx.createDynamicsCompressor(), m = ctx.createGain(), room = ctx.createConvolver(), ir = ctx.createBuffer(2, ctx.sampleRate * 2.4, ctx.sampleRate); m.gain.value = 1.9; const lid = ctx.createDynamicsCompressor(); lid.threshold.value = -5; lid.knee.value = 3; lid.ratio.value = 20; lid.attack.value = .002; lid.release.value = .12; wet = ctx.createGain(); wet.gain.value = .12
  // eco: aberto e longo lá fora, curto e forte entre paredes (wet)
  for (const c of [0, 1]) { const d = ir.getChannelData(c); let low = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length; low += (Math.random() * 2 - 1 - low) * (.5 - .42 * k); d[i] = low * Math.pow(1 - k, 3.2) } } room.buffer = ir; out.connect(press); out.connect(room).connect(wet).connect(press); muffle = ctx.createBiquadFilter(); muffle.frequency.value = 20000; press.connect(muffle).connect(m).connect(lid).connect(ctx.destination)
  noise = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate); for (const c of [0, 1]) { const d = noise.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  const loop = (type, f, q = .7) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = noise; s.loop = true; s.loopStart = Math.random(); b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.value = 0; s.connect(b).connect(v).connect(out); s.start(0, Math.random() * 3); v.f = b.frequency; return v }
  g.sea = loop('lowpass', 480); g.wash = loop('bandpass', 1100, .5); g.rain = loop('highpass', 2600); g.roof = loop('bandpass', 900); g.wind = loop('bandpass', 320, 3); g.fire = loop('bandpass', 1900); g.jet = loop('lowpass', 260); g.rush = loop('bandpass', 620, .5); g.crowd = loop('bandpass', 1500, .6)
  const osc = (type, f) => { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.value = f; v.gain.value = 0; o.connect(v); o.start(); return [o, v] }
  const [, a] = osc('sawtooth', 48), lp = ctx.createBiquadFilter(); lp.frequency.value = 240; a.connect(lp).connect(out); g.motor = a
  const [, b] = osc('sine', 7300); b.connect(out); g.ring = b
  // grilos: um tom agudo picotado, só com a noite calma e longe da água
  { const [o, v] = osc('sine', 4350), v2 = ctx.createGain(), l = ctx.createOscillator(), d = ctx.createGain(); v2.gain.value = 0; l.type = 'square'; l.frequency.value = 23; d.gain.value = .5; l.connect(d).connect(v2.gain); l.start(); v.connect(v2).connect(out); g.bugs = v; v.f = o.frequency }
  // hélice: ruído grave cortado em pás; popa: motorzinho de dois tempos
  const chop = (type, f, hz, depth) => { const s = loop(type, f, 1), v = ctx.createGain(), l = ctx.createOscillator(), d = ctx.createGain(); s.disconnect(); v.gain.value = 1 - depth; l.type = 'sawtooth'; l.frequency.value = hz; d.gain.value = depth; l.connect(d).connect(v.gain); l.start(); s.connect(v).connect(out); return s }
  g.rotor = chop('lowpass', 190, 13, .85); g.boat = chop('bandpass', 260, 27, .7)
}
const burst = (type, f, vol, len, q = 1, at = 0, pan = 0) => { if (!ctx) return; const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain(), t = ctx.currentTime + at; s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; vol *= type === 'lowpass' ? Math.min(6, Math.sqrt(3000 / f)) : 1.5; v.gain.setValueAtTime(Math.max(vol, .001), t); /* o filtro grave come quase todo o ruído: devolve o volume */ v.gain.exponentialRampToValueAtTime(.0005, t + len); if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; s.connect(b).connect(v).connect(p).connect(out) } else s.connect(b).connect(v).connect(out); s.start(t, Math.random() * 2, len + .05); return b }
// passo: o calcanhar bate, a sola arrasta; cada pé de um lado
const FOOT = { wet: [90, .34, 950, .26, .20], floor: [120, 1.1, 1500, .42, .07], wood: [150, 1.5, 420, .7, .11], leaf: [85, .24, 2300, .22, .24] }
export const step = kind => { const [f, a, g2, b, len] = FOOT[kind] ?? FOOT.wet, k = .8 + Math.random() * .4; foot = -foot; burst('lowpass', f * k, a * k, .1, 1.2, 0, foot * .18); burst('bandpass', g2 * k, b * k, len, .7, .035 + Math.random() * .02, foot * .22); if (kind === 'leaf') for (let i = 0; i < 3; i++) burst('highpass', 3200, .05 * Math.random(), .035, 1, .03 + Math.random() * .16, foot * .3); if (kind === 'wood' && Math.random() < .22) burst('bandpass', 310 * k, .22, .28, 11, .05, foot * .2) }
export const click = () => burst('highpass', 3000, .5, .035)
export const crackle = () => { burst('bandpass', 1800, .13, .12, 2); burst('bandpass', 1500, .035, .9, 1, .08) }
export function thunder(dist) { if (!ctx) return; const v = Math.pow(1 - dist * .75, 1.6); burst('lowpass', 160 - dist * 60, v, 3.6 + dist * 2); burst('lowpass', 70, v, 5, 1, .25); if (dist < .4) burst('bandpass', 900, .5, .5) }
export function tone(i, at = 0, vol = .12, type = 'triangle') { if (!ctx) return; const o = ctx.createOscillator(), v = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.value = FREQ[i]; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + .04); v.gain.exponentialRampToValueAtTime(.0005, t + .55); o.connect(v).connect(out); o.start(t); o.stop(t + .6) }
export const SONG = [4, 2, 5, 4, 0]
export const hum = () => SONG.forEach((n, i) => tone(n, .2 + i * .5, .07, 'sine'))
export function ambience(t, { sea = 90, rain = 0, indoors = false, fire = 0, motor = 0, ring = 0, wind = 0, jet = 0, rush = 0, rotor = 0, boat = 0, crowd = 0, under = 0 }) {
  if (!ctx) return; const set = (n, v, k = .3) => { if (Number.isFinite(v)) g[n].gain.setTargetAtTime(v, ctx.currentTime, k) }
  // onda: sobe depressa, quebra e recua devagar pela areia
  const near = Math.max(.1, 1 - sea / 50) * (indoors ? .35 : 1), w = (t / 8.5 + .12 * Math.sin(t * .11)) % 1, wave = w < .22 ? w / .22 : Math.pow(1 - (w - .22) / .78, 1.7)
  set('sea', (.075 + .085 * wave) * near); set('wash', .085 * wave * Math.max(0, 1 - sea / 26) * (indoors ? .2 : 1), .2); g.wash.f.setTargetAtTime(700 + 1500 * wave, ctx.currentTime, .25)
  set('bugs', indoors || under ? 0 : .016 * Math.max(0, 1 - rain * 3) * Math.min(1, Math.max(0, sea - 10) / 25) * (Math.sin(t * 1.9) * Math.sin(t * .37) > -.1 ? 1 : 0), .12); wet.gain.setTargetAtTime(under ? .5 : indoors ? .34 : .12, ctx.currentTime, .4)
  if (rain > .1 && !under && t > dropAt) { dropAt = t + (.03 + Math.random() * .14) / rain; burst('bandpass', (indoors ? 900 : 2400) + Math.random() * 2200, rain * (indoors ? .07 : .035) * Math.random(), .03 + Math.random() * .04, 5, 0, Math.random() * 1.6 - .8) } else if (dropAt > t + 5) dropAt = t
  set('rain', rain * (indoors ? .008 : .05)); set('roof', rain * (indoors ? .045 : .02)); set('wind', wind * (.13 + .10 * Math.sin(t * .31) * Math.sin(t * .13)) * (indoors ? .4 : 1)); g.wind.f.setTargetAtTime(300 + 120 * Math.sin(t * .23), ctx.currentTime, .5)
  set('fire', fire * (.02 + Math.random() * .05), .04); set('motor', motor * .1); set('ring', ring * .035, .4)
  set('jet', jet * .5, .5); set('rush', rush * .5, .4); set('rotor', rotor * 1.1); set('boat', boat * .5); set('crowd', crowd * (.1 + Math.random() * .05), .1); muffle.frequency.setTargetAtTime(under ? 320 : 20000, ctx.currentTime, .06)
}
const beep = (f, at, len, vol, type = 'sine') => { if (!ctx) return; const o = ctx.createOscillator(), v = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.value = f; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(v).connect(out); o.start(t); o.stop(t + len + .05) }
export const ding = () => { beep(659, 0, 1.1, .1); beep(523, .32, 1.4, .1) }
export const alarm = () => { beep(880, 0, .22, .06, 'square'); beep(660, .24, .22, .06, 'square') }
export const boom = (v = 1) => { burst('lowpass', 110, v * 1.4, 2.6); burst('lowpass', 420, v * .8, .8); burst('bandpass', 1600, v * .4, .25) }
export const splash = () => { burst('lowpass', 700, .6, 1.4); burst('highpass', 1800, .4, .7) }
export const cloth = (v = .12) => burst('bandpass', 1300, v * 2.4, .22, .6)
export const creak = () => { burst('bandpass', 240, 1.8, .5, 9); burst('bandpass', 390, 1.1, .7, 12, .12) }
export const scratch = () => { burst('bandpass', 3400, .22, .3, 2); burst('bandpass', 2700, .16, .12, 3, .2) }
export const spark = () => { for (let i = 0; i < 7; i++) burst('highpass', 3500, .14, .04, 1, Math.random() * .6) }
export const heart = () => { burst('lowpass', 70, .42, .16); burst('lowpass', 60, .32, .2, 1, .2) }
