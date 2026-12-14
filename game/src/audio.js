// audio.js — tiny procedural WebAudio sfx: no audio files, no network.
// Every sound is a few oscillators shaped by an envelope.

let ctx = null;
let enabled = true;

export function setSoundEnabled(on) { enabled = on; }
export function soundEnabled() { return enabled; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!enabled) return;
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const t = ac.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.05); },
  move()   { tone(220, 0.12, 'sine', 0.045, 180); },
  hit()    { tone(160, 0.16, 'sawtooth', 0.09, 70); tone(90, 0.2, 'square', 0.05, 50); },
  crit()   { tone(880, 0.22, 'sawtooth', 0.09, 220); },
  miss()   { tone(520, 0.14, 'sine', 0.05, 900); },
  heal()   { tone(523, 0.18, 'sine', 0.06); setTimeout(() => tone(784, 0.24, 'sine', 0.06), 90); },
  buff()   { tone(440, 0.16, 'triangle', 0.06, 660); },
  death()  { tone(300, 0.45, 'sawtooth', 0.08, 55); },
  turn()   { tone(392, 0.12, 'triangle', 0.06); setTimeout(() => tone(587, 0.16, 'triangle', 0.06), 100); },
  win()    { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.07), i * 130)); },
  lose()   { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'triangle', 0.07), i * 150)); },
};
