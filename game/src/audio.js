// audio.js — Suara sintetis WebAudio: mesin, selip, bip, dan fanfare.
//
// Semua suara dibuat dari osilator dan noise — tanpa file audio, tanpa
// jaringan. AudioContext baru dibuat saat gestur pertama pemain (aturan
// autoplay browser); sebelum itu semua panggilan diam-diam tidak berbuat
// apa-apa.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let noiseBuffer = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
  } catch (e) {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  if (engineGain) engineGain.gain.value = 0;
  return muted;
}

// Nada mesin mengikuti kecepatan: makin cepat makin tinggi.
export function engineSound(speedRatio, drifting) {
  if (!ctx || !engineOsc || muted) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165 + (drifting ? 18 : 0), t, 0.08);
  engineGain.gain.setTargetAtTime(0.028 + speedRatio * 0.05, t, 0.1);
}

function beep(freq, dur, type, vol, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function countdownBeep(final) {
  beep(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.12);
}

export function crashSound() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 420;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.25, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  src.connect(f);
  f.connect(g);
  g.connect(ctx.destination);
  src.start(t);
  src.stop(t + 0.32);
}

export function winFanfare() {
  if (!ctx || muted) return;
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => beep(n, 0.35, 'triangle', 0.16, i * 0.16));
}

export function loseSound() {
  if (!ctx || muted) return;
  beep(330, 0.3, 'triangle', 0.14, 0);
  beep(262, 0.45, 'triangle', 0.14, 0.28);
}
