// Lantern Wardens: tiny WebAudio bleeps, generated in code. No audio files.

let audioCtx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, start, length, type, gainValue) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
  gain.gain.setValueAtTime(gainValue, ctx.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + length + 0.02);
}

export function playSound(kind) {
  if (muted) return;
  if (kind === 'select') tone(660, 0, 0.08, 'sine', 0.05);
  else if (kind === 'move') tone(330, 0, 0.12, 'triangle', 0.06);
  else if (kind === 'hit') {
    tone(180, 0, 0.16, 'square', 0.07);
    tone(90, 0.03, 0.2, 'sawtooth', 0.05);
  } else if (kind === 'miss') tone(520, 0, 0.14, 'sine', 0.04);
  else if (kind === 'guard') {
    tone(440, 0, 0.12, 'triangle', 0.05);
    tone(554, 0.08, 0.14, 'triangle', 0.05);
  } else if (kind === 'counter') tone(240, 0, 0.14, 'square', 0.06);
  else if (kind === 'heal') {
    tone(523, 0, 0.16, 'sine', 0.05);
    tone(784, 0.1, 0.2, 'sine', 0.05);
  } else if (kind === 'win') {
    [523, 659, 784, 1046].forEach((freq, i) => tone(freq, i * 0.14, 0.28, 'triangle', 0.07));
  } else if (kind === 'lose') {
    [392, 330, 262].forEach((freq, i) => tone(freq, i * 0.18, 0.3, 'triangle', 0.06));
  }
}
