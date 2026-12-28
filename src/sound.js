// Som todo sintetizado, sem arquivos: mar, chuva, vento, fogo, trovão, rádio, gerador, zumbido e notas.
let ctx, noise, out, muffle; const g = {}
export const NOTES = ['dó', 'ré', 'mi', 'fá', 'sol', 'lá', 'si'], FREQ = [261.6, 293.7, 329.6, 349.2, 392, 440, 493.9]
export function startSound() {
  if (ctx) return ctx.resume()
  ctx = new AudioContext(); out = ctx.createDynamicsCompressor(); const m = ctx.createGain(); m.gain.value = .9; muffle = ctx.createBiquadFilter(); muffle.frequency.value = 20000; out.connect(muffle).connect(m).connect(ctx.destination)
  noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const loop = (type, f, q = .7) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = noise; s.loop = true; s.loopStart = Math.random(); b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.value = 0; s.connect(b).connect(v).connect(out); s.start(0, Math.random() * 3); v.f = b.frequency; return v }
  g.sea = loop('lowpass', 480); g.rain = loop('highpass', 2600); g.roof = loop('bandpass', 900); g.wind = loop('bandpass', 320, 3); g.fire = loop('bandpass', 1900); g.jet = loop('lowpass', 260); g.rush = loop('bandpass', 620, .5); g.crowd = loop('bandpass', 1500, .6)
  const osc = (type, f) => { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.value = f; v.gain.value = 0; o.connect(v); o.start(); return [o, v] }
  const [, a] = osc('sawtooth', 48), lp = ctx.createBiquadFilter(); lp.frequency.value = 240; a.connect(lp).connect(out); g.motor = a
  const [, b] = osc('sine', 7300); b.connect(out); g.ring = b
  // hélice: ruído grave cortado em pás; popa: motorzinho de dois tempos
  const chop = (type, f, hz, depth) => { const s = loop(type, f, 1), v = ctx.createGain(), l = ctx.createOscillator(), d = ctx.createGain(); s.disconnect(); v.gain.value = 1 - depth; l.type = 'sawtooth'; l.frequency.value = hz; d.gain.value = depth; l.connect(d).connect(v.gain); l.start(); s.connect(v).connect(out); return s }
  g.rotor = chop('lowpass', 190, 13, .85); g.boat = chop('bandpass', 260, 27, .7)
}
const burst = (type, f, vol, len, q = 1, at = 0) => { if (!ctx) return; const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain(), t = ctx.currentTime + at; s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(b).connect(v).connect(out); s.start(t, Math.random() * 2, len + .05); return b }
export const step = kind => burst('bandpass', { wet: 1100, floor: 260, wood: 180, leaf: 700 }[kind] + Math.random() * 160, kind === 'floor' ? .16 : .1, kind === 'leaf' ? .22 : .15, .9)
export const click = () => burst('highpass', 3000, .16, .03)
export const crackle = () => { burst('bandpass', 1800, .13, .12, 2); burst('bandpass', 1500, .035, .9, 1, .08) }
export function thunder(dist) { if (!ctx) return; const v = 1.1 - dist * .7; burst('lowpass', 160 - dist * 60, v, 3.6 + dist * 2); burst('lowpass', 70, v, 5, 1, .25); if (dist < .4) burst('bandpass', 900, .5, .5) }
export function tone(i, at = 0, vol = .12, type = 'triangle') { if (!ctx) return; const o = ctx.createOscillator(), v = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.value = FREQ[i]; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + .04); v.gain.exponentialRampToValueAtTime(.0005, t + .55); o.connect(v).connect(out); o.start(t); o.stop(t + .6) }
export const SONG = [4, 2, 5, 4, 0]
export const hum = () => SONG.forEach((n, i) => tone(n, .2 + i * .5, .07, 'sine'))
export function ambience(t, { sea = 90, rain = 0, indoors = false, fire = 0, motor = 0, ring = 0, wind = 0, jet = 0, rush = 0, rotor = 0, boat = 0, crowd = 0, under = 0 }) {
  if (!ctx) return; const set = (n, v, k = .3) => { if (Number.isFinite(v)) g[n].gain.setTargetAtTime(v, ctx.currentTime, k) }
  set('sea', (.09 + .05 * Math.sin(t * .55)) * Math.max(.1, 1 - sea / 50) * (indoors ? .35 : 1)); set('rain', rain * (indoors ? .006 : .03)); set('roof', rain * (indoors ? .07 : .02)); set('wind', wind * (.05 + .04 * Math.sin(t * .31) * Math.sin(t * .13)) * (indoors ? .4 : 1)); g.wind.f.setTargetAtTime(300 + 120 * Math.sin(t * .23), ctx.currentTime, .5)
  set('fire', fire * (.02 + Math.random() * .05), .04); set('motor', motor * .22); set('ring', ring * .035, .4)
  set('jet', jet * .5, .5); set('rush', rush * .5, .4); set('rotor', rotor * 1.4); set('boat', boat * .5); set('crowd', crowd * (.1 + Math.random() * .05), .1); muffle.frequency.setTargetAtTime(under ? 320 : 20000, ctx.currentTime, .06)
}
const beep = (f, at, len, vol, type = 'sine') => { if (!ctx) return; const o = ctx.createOscillator(), v = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.value = f; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(v).connect(out); o.start(t); o.stop(t + len + .05) }
export const ding = () => { beep(659, 0, 1.1, .1); beep(523, .32, 1.4, .1) }
export const alarm = () => { beep(880, 0, .22, .06, 'square'); beep(660, .24, .22, .06, 'square') }
export const boom = (v = 1) => { burst('lowpass', 110, v * 1.4, 2.6); burst('lowpass', 420, v * .8, .8); burst('bandpass', 1600, v * .4, .25) }
export const splash = () => { burst('lowpass', 700, 1.2, 1.4); burst('highpass', 1800, .4, .7) }
export const cloth = (v = .12) => burst('bandpass', 1300, v, .22, .6)
export const creak = () => { burst('bandpass', 240, .5, .5, 9); burst('bandpass', 390, .3, .7, 12, .12) }
export const scratch = () => { burst('bandpass', 3400, .22, .3, 2); burst('bandpass', 2700, .16, .12, 3, .2) }
export const spark = () => { for (let i = 0; i < 7; i++) burst('highpass', 3500, .3, .04, 1, Math.random() * .6) }
export const heart = () => { burst('lowpass', 70, .9, .16); burst('lowpass', 60, .7, .2, 1, .2) }
