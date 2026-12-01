// KEBUN SENJA — synthesised sounds.
// One job: every sound the garden makes, built from WebAudio oscillators
// and filtered noise. No audio files, no network.
let ctx = null;
let muted = false;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, dur, type, gain, when = 0, slideTo = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, gain, filterFreq, when = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  plant() {
    tone(520, 0.12, 'sine', 0.16, 0, 760);
    noise(0.06, 0.05, 2400);
  },
  water() {
    noise(0.35, 0.14, 1400);
    tone(300, 0.3, 'sine', 0.05, 0, 180);
  },
  harvest() {
    tone(660, 0.1, 'triangle', 0.18);
    tone(880, 0.14, 'triangle', 0.18, 0.08);
  },
  coin() {
    tone(988, 0.09, 'square', 0.07);
    tone(1319, 0.16, 'square', 0.07, 0.07);
  },
  pest() {
    tone(220, 0.12, 'sawtooth', 0.1, 0, 140);
  },
  error() {
    tone(180, 0.14, 'square', 0.08, 0, 120);
  },
  click() {
    tone(700, 0.05, 'sine', 0.1);
  },
  sleep() {
    // A short pentatonic lullaby for the end of the day.
    const notes = [523, 587, 659, 784, 880];
    notes.forEach((f, i) => tone(f, 0.32, 'sine', 0.1, i * 0.11));
  },
  win() {
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((f, i) => tone(f, 0.4, 'triangle', 0.14, i * 0.12));
  },
};
