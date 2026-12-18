// sound.js — every table noise synthesized with WebAudio; no audio files.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, { gain = 0.08, delay = 0, freq = 2400 } = {}) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, (ac.sampleRate * dur) | 0);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  deal() { noise(0.09, { gain: 0.05, freq: 3200 }); },
  flip() { noise(0.07, { gain: 0.07, freq: 2000 }); tone(620, 0.06, { gain: 0.03 }); },
  chips() { for (let i = 0; i < 3; i++) tone(2600 + Math.random() * 900, 0.045, { type: 'square', gain: 0.035, delay: i * 0.045 }); },
  check() { tone(180, 0.09, { type: 'triangle', gain: 0.14 }); tone(160, 0.09, { type: 'triangle', gain: 0.12, delay: 0.11 }); },
  fold() { noise(0.12, { gain: 0.04, freq: 1200 }); },
  raise() { sfx.chips(); tone(440, 0.12, { type: 'triangle', gain: 0.07, slideTo: 660 }); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, { type: 'triangle', gain: 0.11, delay: i * 0.11 })); sfx.chips(); },
  lose() { [392, 330, 262].forEach((f, i) => tone(f, 0.3, { type: 'triangle', gain: 0.09, delay: i * 0.14 })); },
  click() { tone(880, 0.05, { gain: 0.05 }); },
};
