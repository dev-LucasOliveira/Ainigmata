// Som todo sintetizado: ondas, passos e fogo, sem arquivos de áudio.
let ctx, noise, sea, fire;
export function startSound() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext(); noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (type, f) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; g.gain.value = 0; s.connect(b).connect(g).connect(ctx.destination); s.start(); return g; };
  sea = loop('lowpass', 520); fire = loop('bandpass', 1900);
}
export function step(wet) {
  if (!ctx) return; const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
  s.buffer = noise; b.type = 'bandpass'; b.frequency.value = (wet ? 1100 : 480) + Math.random() * 150; g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.001, t + .16);
  s.connect(b).connect(g).connect(ctx.destination); s.start(t, Math.random() * 2, .2);
}
export function ambience(t, seaDistance, burning) {
  if (!ctx) return;
  sea.gain.setTargetAtTime((.05 + .035 * Math.sin(t * .55)) * Math.max(.12, 1 - seaDistance / 55), ctx.currentTime, .3);
  fire.gain.setTargetAtTime(burning ? .012 + Math.random() * .02 : 0, ctx.currentTime, .05);
}
