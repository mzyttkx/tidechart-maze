// Tiny WebAudio voice: no files, just oscillators shaped like water drops,
// brass and coral. Created lazily on the first user gesture.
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

function tone(freqFrom, freqTo, seconds, type, gainPeak, delay = 0) {
  if (!enabled) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + seconds);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

export const sfx = {
  step() { tone(320 + Math.random() * 60, 210, 0.09, 'sine', 0.045); },
  bump() { tone(140, 90, 0.1, 'triangle', 0.06); },
  key() { tone(880, 880, 0.12, 'triangle', 0.09); tone(1318, 1318, 0.2, 'triangle', 0.09, 0.09); },
  locked() { tone(220, 180, 0.16, 'square', 0.035); tone(185, 150, 0.2, 'square', 0.035, 0.13); },
  sting() { tone(620, 140, 0.32, 'sawtooth', 0.07); },
  hint() { tone(523, 784, 0.22, 'sine', 0.07); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.34, 'triangle', 0.1, i * 0.13)); },
};
