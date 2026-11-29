// Synthesised sound for Gravitas Sandbox: every effect is built with the
// Web Audio API, so the game ships no audio files and works fully offline.
let ctx = null;
let enabled = true;

export function setSoundEnabled(on) {
  enabled = on;
}

export function isSoundEnabled() {
  return enabled;
}

function audio() {
  if (!enabled) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type, gain, slideTo) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur + 0.02);
}

export function playSpawn() {
  tone(420, 0.09, 'sine', 0.12, 640);
}

export function playThud(mag) {
  const v = Math.min(0.3, 0.04 + mag * 0.008);
  tone(90 + Math.min(60, mag), 0.12, 'triangle', v, 55);
}

export function playBoom() {
  tone(160, 0.5, 'sawtooth', 0.25, 40);
  tone(70, 0.6, 'sine', 0.3, 30);
}

export function playChime() {
  tone(660, 0.18, 'sine', 0.16);
  setTimeout(() => tone(880, 0.22, 'sine', 0.16), 120);
  setTimeout(() => tone(1320, 0.3, 'sine', 0.14), 260);
}

export function playClick() {
  tone(700, 0.05, 'square', 0.06);
}
